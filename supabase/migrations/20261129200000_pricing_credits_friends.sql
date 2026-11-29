-- Preismodell (docs/pricing.md):
--   Gratis   – 10 KI-Aktionen pro Monat (ein Topf für alles)
--   Friends  – 50 KI-Aktionen pro Monat, vergibt der Admin (profiles.ai_tier)
--   Premium  – Abo, faire Limits je Funktion (ai_group_limits) + Kostendeckel
--   Einzelkäufe – Guthaben je Funktion (ai_credits), greift, wenn der Monatstopf
--                 leer ist; gutgeschrieben vom RevenueCat-Webhook.
--
-- Eine „KI-Aktion“ ist nur, was der Nutzer bewusst auslöst: Essensanalyse
-- (food_photo / food_text), Trainingsplan, Essensplan. Interne Folgeanfragen
-- (nutrition_fallback, exercise_detail, meal_swap …) zählen nicht in den Topf,
-- nur in den Kostendeckel.

-- ── 1. Abrechenbare KI-Aktionen ──────────────────────────────────────────────
create or replace function public.ai_is_billable(p_feature text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select coalesce(p_feature in ('food_photo', 'food_text', 'training_plan', 'meal_plan'), false);
$$;

-- ── 2. Friends-Stufe ─────────────────────────────────────────────────────────
alter table public.profiles add column if not exists ai_tier text;
alter table public.profiles add constraint profiles_ai_tier_check
  check (ai_tier is null or ai_tier in ('friends'));

-- Wie is_premium: nur serverseitig (Admin-Panel / service_role) änderbar.
create or replace function public.protect_premium_columns()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.is_premium      := false;
    new.premium_until   := null;
    new.premium_product := null;
    new.ai_tier         := null;
  else
    new.is_premium      := old.is_premium;
    new.premium_until   := old.premium_until;
    new.premium_product := old.premium_product;
    new.ai_tier         := old.ai_tier;
  end if;
  return new;
end;
$$;

alter table public.ai_limit_defaults drop constraint ai_limit_defaults_tier_check;
alter table public.ai_limit_defaults add constraint ai_limit_defaults_tier_check
  check (tier in ('free', 'friends', 'premium'));
alter table public.ai_group_limits drop constraint ai_group_limits_tier_check;
alter table public.ai_group_limits add constraint ai_group_limits_tier_check
  check (tier in ('free', 'friends', 'premium'));

-- ── 3. Limits ────────────────────────────────────────────────────────────────
-- Gratis: 10 Aktionen/Monat aus einem Topf, kein Tageslimit mehr, Kostendeckel 1 $.
update public.ai_limit_defaults
   set daily_request_limit = null, monthly_request_limit = 10, monthly_cost_cap_usd = 1, updated_at = now()
 where tier = 'free';
insert into public.ai_limit_defaults (tier, daily_request_limit, monthly_request_limit, monthly_cost_cap_usd)
values ('friends', null, 50, 2)
on conflict (tier) do nothing;
-- Gratis hat keine Kontingente je Funktion mehr (ein gemeinsamer Topf).
update public.ai_group_limits
   set daily_limit = null, monthly_limit = null, updated_at = now()
 where tier = 'free';

-- ── 4. Guthaben aus Einzelkäufen ─────────────────────────────────────────────
create table public.ai_credits (
  user_id     uuid not null references auth.users(id) on delete cascade,
  quota_group text not null check (quota_group in ('scan', 'training_plan', 'meal_plan')),
  balance     integer not null default 0 check (balance >= 0),
  updated_at  timestamptz not null default now(),
  primary key (user_id, quota_group)
);

alter table public.ai_credits enable row level security;
create policy ai_credits_owner_select on public.ai_credits
  for select to authenticated using (auth.uid() = user_id);

-- Jede Gutschrift einzeln; transaction_id verhindert doppelte Gutschrift,
-- wenn RevenueCat ein Event erneut schickt.
create table public.ai_credit_grants (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  quota_group    text not null check (quota_group in ('scan', 'training_plan', 'meal_plan')),
  amount         integer not null check (amount <> 0),
  source         text not null check (source in ('purchase', 'admin')),
  transaction_id text unique,
  product_id     text,
  created_by     uuid,
  created_at     timestamptz not null default now()
);

create index ai_credit_grants_user_idx on public.ai_credit_grants (user_id, created_at desc);
alter table public.ai_credit_grants enable row level security;
create policy ai_credit_grants_owner_select on public.ai_credit_grants
  for select to authenticated using (auth.uid() = user_id);

-- Gutschrift (idempotent über transaction_id). true = gebucht, false = schon vorhanden.
create function public.ai_grant_credits(
  p_user_id uuid,
  p_group text,
  p_amount integer,
  p_source text,
  p_transaction_id text default null,
  p_product_id text default null,
  p_created_by uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  insert into public.ai_credit_grants (user_id, quota_group, amount, source, transaction_id, product_id, created_by)
  values (p_user_id, p_group, p_amount, p_source, p_transaction_id, p_product_id, p_created_by)
  on conflict (transaction_id) do nothing
  returning id into v_id;

  if v_id is null then
    return false;
  end if;

  insert into public.ai_credits (user_id, quota_group, balance, updated_at)
  values (p_user_id, p_group, greatest(p_amount, 0), now())
  on conflict (user_id, quota_group) do update
    set balance = greatest(public.ai_credits.balance + p_amount, 0), updated_at = now();
  return true;
end;
$$;
revoke all on function public.ai_grant_credits(uuid, text, integer, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.ai_grant_credits(uuid, text, integer, text, text, text, uuid) to service_role;

-- Verbraucht ein Guthaben (nach erfolgreicher KI-Antwort). false = keins da.
create function public.ai_consume_credit(p_user_id uuid, p_group text)
returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  with used as (
    update public.ai_credits
       set balance = balance - 1, updated_at = now()
     where user_id = p_user_id and quota_group = p_group and balance > 0
    returning 1
  )
  select exists (select 1 from used);
$$;
revoke all on function public.ai_consume_credit(uuid, text) from public, anon, authenticated;
grant execute on function public.ai_consume_credit(uuid, text) to service_role;

-- ── 5. Limit-Prüfung ─────────────────────────────────────────────────────────
create or replace function public.ai_quota_status(p_user_id uuid, p_feature text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz          constant text := 'Europe/Berlin';
  v_day_start   timestamptz := date_trunc('day', now() at time zone v_tz) at time zone v_tz;
  v_month_start timestamptz := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  v_premium     boolean;
  v_ai_tier     text;
  v_tier        text;
  v_lim         public.user_limits%rowtype;
  v_def         public.ai_limit_defaults%rowtype;
  v_grp         public.ai_group_limits%rowtype;
  v_group       text := public.ai_feature_group(p_feature);
  v_billable    boolean := public.ai_is_billable(p_feature);
  v_reset       timestamptz;
  v_used_today  integer;
  v_used_month  integer;
  v_cost_month  numeric;
  v_grp_today   integer := 0;
  v_grp_month   integer := 0;
  v_daily       integer;
  v_monthly     integer;
  v_cap         numeric;
  v_unlimited   boolean;
  v_blocked     boolean;
  v_credit      integer := 0;
  v_credits     jsonb;
  v_pot_empty   boolean;
  v_use_credit  boolean := false;
  v_reason      text;
begin
  select coalesce(p.is_premium, false), p.ai_tier into v_premium, v_ai_tier
    from public.profiles p where p.id = p_user_id;
  v_premium := coalesce(v_premium, false);
  v_tier := case when v_premium then 'premium' when v_ai_tier = 'friends' then 'friends' else 'free' end;

  select * into v_lim from public.user_limits where user_id = p_user_id;
  select * into v_def from public.ai_limit_defaults where tier = v_tier;
  if v_group is not null then
    select * into v_grp from public.ai_group_limits
      where tier = v_tier and quota_group = v_group;
  end if;

  v_reset := coalesce(v_lim.usage_reset_at, '-infinity'::timestamptz);

  -- Tag + Kosten: alle Anfragen; Monat: nur abrechenbare KI-Aktionen.
  select
    count(*) filter (where created_at >= greatest(v_day_start, v_reset)),
    count(*) filter (where created_at >= greatest(v_month_start, v_reset) and public.ai_is_billable(feature)),
    coalesce(sum(cost_usd) filter (where created_at >= greatest(v_month_start, v_reset)), 0),
    count(*) filter (
      where created_at >= greatest(v_day_start, v_reset)
        and v_group is not null and public.ai_is_billable(feature)
        and public.ai_feature_group(feature) = v_group
    ),
    count(*) filter (
      where created_at >= greatest(v_month_start, v_reset)
        and v_group is not null and public.ai_is_billable(feature)
        and public.ai_feature_group(feature) = v_group
    )
  into v_used_today, v_used_month, v_cost_month, v_grp_today, v_grp_month
  from public.ai_logs
  where user_id = p_user_id and status = 'success' and created_at >= v_month_start;

  select coalesce(jsonb_object_agg(quota_group, balance), '{}'::jsonb) into v_credits
    from public.ai_credits where user_id = p_user_id;
  if v_group is not null then
    v_credit := coalesce((v_credits ->> v_group)::integer, 0);
  end if;

  v_daily     := coalesce(v_lim.daily_request_limit, v_def.daily_request_limit);
  v_monthly   := coalesce(v_lim.monthly_request_limit, v_def.monthly_request_limit);
  v_cap       := coalesce(v_lim.monthly_cost_cap_usd, v_def.monthly_cost_cap_usd);
  v_unlimited := coalesce(v_lim.unlimited, false);
  v_blocked   := coalesce(v_lim.ai_blocked, false);

  v_pot_empty := v_monthly is not null and v_used_month >= v_monthly;
  -- Monatstopf leer → für abrechenbare Aktionen Guthaben aus Einzelkäufen nutzen
  v_use_credit := not v_unlimited and v_billable and v_pot_empty and v_credit > 0;

  v_reason := case
    when v_blocked then 'blocked'
    when v_unlimited then null
    when v_daily is not null and v_used_today >= v_daily then 'daily_limit'
    when v_billable and v_pot_empty and not v_use_credit then 'monthly_limit'
    when v_cap is not null and v_cost_month >= v_cap then 'monthly_cost_cap'
    when v_billable and v_grp.daily_limit is not null and v_grp_today >= v_grp.daily_limit then 'feature_daily_limit'
    when v_billable and v_grp.monthly_limit is not null and v_grp_month >= v_grp.monthly_limit then 'feature_monthly_limit'
    else null
  end;

  return jsonb_build_object(
    'allowed', v_reason is null,
    'reason', v_reason,
    'tier', v_tier,
    'unlimited', v_unlimited,
    'blocked', v_blocked,
    'blocked_reason', v_lim.blocked_reason,
    'used_today', v_used_today,
    'used_month', v_used_month,
    'cost_month_usd', round(v_cost_month, 4),
    'daily_limit', v_daily,
    'monthly_limit', v_monthly,
    'monthly_remaining', case when v_monthly is null then null else greatest(v_monthly - v_used_month, 0) end,
    'monthly_cost_cap_usd', v_cap,
    'has_override', v_lim.user_id is not null,
    'usage_reset_at', v_lim.usage_reset_at,
    'daily_resets_at', (date_trunc('day', now() at time zone v_tz) + interval '1 day') at time zone v_tz,
    'monthly_resets_at', (date_trunc('month', now() at time zone v_tz) + interval '1 month') at time zone v_tz,
    'credits', v_credits,
    'use_credit', v_use_credit,
    'feature', p_feature,
    'feature_group', v_group,
    'feature_billable', v_billable,
    'feature_daily_limit', v_grp.daily_limit,
    'feature_monthly_limit', v_grp.monthly_limit,
    'feature_used_today', case when v_group is null then null else v_grp_today end,
    'feature_used_month', case when v_group is null then null else v_grp_month end,
    'feature_remaining', case
      when v_group is null then null
      when v_grp.monthly_limit is not null then greatest(v_grp.monthly_limit - v_grp_month, 0)
      when v_grp.daily_limit is not null then greatest(v_grp.daily_limit - v_grp_today, 0)
      else null
    end
  );
end;
$$;
revoke all on function public.ai_quota_status(uuid, text) from public, anon, authenticated;
grant execute on function public.ai_quota_status(uuid, text) to service_role;
