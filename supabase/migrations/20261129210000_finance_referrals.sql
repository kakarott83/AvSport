-- ─────────────────────────────────────────────────────────────────────────────
-- Finanzen (Kosten ↔ Einnahmen), Kostenbremse und „Freunde werben Freunde“
-- ─────────────────────────────────────────────────────────────────────────────
-- Ziel: nie mehr KI-Kosten verursachen, als reinkommt.
--
-- 1. ai_logs.paid_by: wer eine Anfrage „bezahlt“ — free / friends / bonus
--    (unbezahlt) oder premium / credit (bezahlt) / unlimited (Admin-Freigabe).
-- 2. finance_settings (eine Zeile, nur Admin-Panel):
--      free_budget_usd   – Monatsbudget für UNBEZAHLTE KI-Nutzung (Gratis,
--                          Friends, Bonus-Guthaben aus Einladungen). Ist es
--                          aufgebraucht, pausieren diese Anfragen bis zum
--                          Monatsende (reason 'service_budget'); Premium und
--                          gekaufte Pakete laufen weiter.
--      total_budget_usd  – harte Obergrenze für ALLE KI-Kosten (null = aus,
--                          reason 'global_budget').
--      warn_pct          – ab diesem Anteil zeigt das Admin-Panel eine Warnung.
--      fixed_costs       – monatliche Fixkosten (Supabase, Developer-Konten …)
--                          für die Gewinn-/Verlust-Rechnung.
--      referral_*        – Einstellungen für Einladungen.
-- 3. revenue_events: Einnahmen aus dem RevenueCat-Webhook (Abos, Pakete,
--    Erstattungen) inkl. geschätztem Netto nach Steuer + Store-Gebühr.
-- 4. Bonus-Guthaben (quota_group 'bonus') — gilt für alle KI-Funktionen, wird
--    nach dem Gratis-Kontingent und nach gekauftem Guthaben verbraucht.
-- 5. Einladungen: profiles.referral_code, Tabelle referrals,
--    my_referral_code() / redeem_referral_code(code) für die App, Belohnung des
--    Werbenden per Trigger nach der ersten echten KI-Aktion des Geworbenen.
-- 6. admin_get_finance(): Monatsübersicht für das Admin-Panel.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 0. Indizes (ai_quota_status summiert pro Anfrage über den Monat) ─────────
create index if not exists ai_logs_user_created_idx on public.ai_logs (user_id, created_at desc);
create index if not exists ai_logs_created_idx on public.ai_logs (created_at desc);

-- ── 1. Wer bezahlt die Anfrage? ──────────────────────────────────────────────
alter table public.ai_logs add column if not exists paid_by text;
alter table public.ai_logs add constraint ai_logs_paid_by_check
  check (paid_by is null or paid_by in ('free', 'friends', 'bonus', 'premium', 'credit', 'unlimited'));

-- ── 2. Einstellungen ─────────────────────────────────────────────────────────
create table public.finance_settings (
  id                     integer primary key default 1 check (id = 1),
  free_budget_usd        numeric(10, 2) default 20 check (free_budget_usd is null or free_budget_usd >= 0),
  total_budget_usd       numeric(10, 2) check (total_budget_usd is null or total_budget_usd >= 0),
  warn_pct               integer not null default 80 check (warn_pct between 1 and 100),
  usd_per_eur            numeric(6, 4) not null default 1.08 check (usd_per_eur > 0),
  fixed_costs            jsonb not null default '[]'::jsonb,
  referral_enabled       boolean not null default true,
  referral_bonus_new     integer not null default 5 check (referral_bonus_new between 0 and 100),
  referral_bonus_referrer integer not null default 10 check (referral_bonus_referrer between 0 and 100),
  referral_max           integer not null default 10 check (referral_max between 0 and 1000),
  updated_at             timestamptz not null default now(),
  updated_by             uuid
);
alter table public.finance_settings enable row level security;
-- Keine Policies: nur service_role (admin-api, ai-proxy über security-definer-Funktionen).

insert into public.finance_settings (id, fixed_costs) values (1, '[
  {"name": "Supabase Pro", "eur_month": 25},
  {"name": "Apple Developer (99 €/Jahr)", "eur_month": 8.25},
  {"name": "Google Play (25 € einmalig)", "eur_month": 0}
]'::jsonb)
on conflict (id) do nothing;

-- ── 3. Einnahmen ─────────────────────────────────────────────────────────────
create table public.revenue_events (
  id              uuid primary key default gen_random_uuid(),
  rc_event_id     text not null unique,
  user_id         uuid references auth.users(id) on delete set null,
  event_type      text not null,
  product_id      text,
  kind            text not null check (kind in ('subscription', 'pack', 'refund')),
  store           text,
  environment     text,
  currency        text,
  price_local     numeric(12, 4),
  price_usd       numeric(12, 4) not null,
  net_usd         numeric(12, 4) not null,
  occurred_at     timestamptz not null,
  created_at      timestamptz not null default now()
);
create index revenue_events_occurred_idx on public.revenue_events (occurred_at desc);
alter table public.revenue_events enable row level security;
-- Keine Policies: nur Webhook + Admin-Panel (service_role).

-- ── 4. Bonus-Guthaben ────────────────────────────────────────────────────────
alter table public.ai_credits drop constraint ai_credits_quota_group_check;
alter table public.ai_credits add constraint ai_credits_quota_group_check
  check (quota_group in ('scan', 'training_plan', 'meal_plan', 'bonus'));
alter table public.ai_credit_grants drop constraint ai_credit_grants_quota_group_check;
alter table public.ai_credit_grants add constraint ai_credit_grants_quota_group_check
  check (quota_group in ('scan', 'training_plan', 'meal_plan', 'bonus'));
alter table public.ai_credit_grants drop constraint ai_credit_grants_source_check;
alter table public.ai_credit_grants add constraint ai_credit_grants_source_check
  check (source in ('purchase', 'admin', 'referral'));

-- ── 5. Einladungen ───────────────────────────────────────────────────────────
alter table public.profiles add column if not exists referral_code text unique;

create table public.referrals (
  referred_id  uuid primary key references auth.users(id) on delete cascade,
  referrer_id  uuid not null references auth.users(id) on delete cascade,
  code         text not null,
  created_at   timestamptz not null default now(),
  rewarded_at  timestamptz,
  check (referred_id <> referrer_id)
);
create index referrals_referrer_idx on public.referrals (referrer_id);
alter table public.referrals enable row level security;
create policy referrals_participant_select on public.referrals
  for select to authenticated using (auth.uid() = referrer_id or auth.uid() = referred_id);

-- referral_code darf der Client nicht selbst setzen.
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
    new.referral_code   := null;
  else
    new.is_premium      := old.is_premium;
    new.premium_until   := old.premium_until;
    new.premium_product := old.premium_product;
    new.ai_tier         := old.ai_tier;
    new.referral_code   := old.referral_code;
  end if;
  return new;
end;
$$;

/** Eigener Einladungscode + Statistik; legt den Code beim ersten Aufruf an. */
create function public.my_referral_code()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_code     text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_set      public.finance_settings%rowtype;
  i          integer;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  select * into v_set from public.finance_settings where id = 1;

  select referral_code into v_code from public.profiles where id = v_uid;
  while v_code is null loop
    v_code := 'AV';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::integer, 1);
    end loop;
    begin
      update public.profiles set referral_code = v_code where id = v_uid and referral_code is null;
      if not found then
        select referral_code into v_code from public.profiles where id = v_uid;
        if v_code is null then
          raise exception 'profile missing';
        end if;
      end if;
    exception when unique_violation then
      v_code := null;
    end;
  end loop;

  return jsonb_build_object(
    'code', v_code,
    'enabled', coalesce(v_set.referral_enabled, false),
    'bonus_new', coalesce(v_set.referral_bonus_new, 0),
    'bonus_referrer', coalesce(v_set.referral_bonus_referrer, 0),
    'max', coalesce(v_set.referral_max, 0),
    'invited', (select count(*) from public.referrals where referrer_id = v_uid),
    'rewarded', (select count(*) from public.referrals where referrer_id = v_uid and rewarded_at is not null),
    'was_referred', exists (select 1 from public.referrals where referred_id = v_uid),
    'can_redeem', not exists (select 1 from public.referrals where referred_id = v_uid)
      and (select created_at from auth.users where id = v_uid) > now() - interval '7 days'
  );
end;
$$;
revoke all on function public.my_referral_code() from public, anon;
grant execute on function public.my_referral_code() to authenticated;

/** Code eines Freundes einlösen (nur in den ersten 7 Tagen nach der Registrierung). */
create function public.redeem_referral_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_code     text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_referrer uuid;
  v_set      public.finance_settings%rowtype;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  select * into v_set from public.finance_settings where id = 1;
  if not coalesce(v_set.referral_enabled, false) then
    return jsonb_build_object('ok', false, 'reason', 'disabled');
  end if;
  if exists (select 1 from public.referrals where referred_id = v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'already_referred');
  end if;
  if (select created_at from auth.users where id = v_uid) <= now() - interval '7 days' then
    return jsonb_build_object('ok', false, 'reason', 'too_late');
  end if;

  select id into v_referrer from public.profiles where referral_code = v_code;
  if v_referrer is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_code');
  end if;
  if v_referrer = v_uid then
    return jsonb_build_object('ok', false, 'reason', 'own_code');
  end if;
  -- Gegenseitiges Werben (A wirbt B, B wirbt A) zählt nicht.
  if exists (select 1 from public.referrals where referred_id = v_referrer and referrer_id = v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'mutual');
  end if;
  if (select count(*) from public.referrals where referrer_id = v_referrer) >= v_set.referral_max then
    return jsonb_build_object('ok', false, 'reason', 'referrer_limit');
  end if;

  insert into public.referrals (referred_id, referrer_id, code) values (v_uid, v_referrer, v_code);
  if v_set.referral_bonus_new > 0 then
    perform public.ai_grant_credits(v_uid, 'bonus', v_set.referral_bonus_new, 'referral', 'ref-in:' || v_uid::text, null, null);
  end if;
  return jsonb_build_object('ok', true, 'bonus', v_set.referral_bonus_new);
end;
$$;
revoke all on function public.redeem_referral_code(text) from public, anon;
grant execute on function public.redeem_referral_code(text) to authenticated;

/** Belohnt den Werbenden nach der ersten erfolgreichen, zählenden KI-Aktion des Geworbenen. */
create function public.referral_reward_on_ai_log()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ref    public.referrals%rowtype;
  v_amount integer;
begin
  if new.status <> 'success' or new.user_id is null or not public.ai_is_billable(new.feature) then
    return new;
  end if;
  update public.referrals set rewarded_at = now()
   where referred_id = new.user_id and rewarded_at is null
  returning * into v_ref;
  if not found then
    return new;
  end if;
  select referral_bonus_referrer into v_amount from public.finance_settings where id = 1;
  if coalesce(v_amount, 0) > 0 then
    perform public.ai_grant_credits(v_ref.referrer_id, 'bonus', v_amount, 'referral', 'ref-out:' || new.user_id::text, null, null);
  end if;
  return new;
end;
$$;
revoke all on function public.referral_reward_on_ai_log() from public, anon, authenticated;

create trigger ai_logs_referral_reward
  after insert on public.ai_logs
  for each row execute function public.referral_reward_on_ai_log();

-- ── 6. Limits inkl. Bonus-Guthaben und Kostenbremse ──────────────────────────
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
  v_set         public.finance_settings%rowtype;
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
  v_bonus       integer := 0;
  v_credits     jsonb;
  v_pot_empty   boolean;
  v_use_credit  boolean := false;
  v_credit_grp  text;
  v_paid_by     text;
  v_unpaid_all  numeric := 0;
  v_total_all   numeric := 0;
  v_reason      text;
begin
  select coalesce(p.is_premium, false), p.ai_tier into v_premium, v_ai_tier
    from public.profiles p where p.id = p_user_id;
  v_premium := coalesce(v_premium, false);
  v_tier := case when v_premium then 'premium' when v_ai_tier = 'friends' then 'friends' else 'free' end;

  select * into v_lim from public.user_limits where user_id = p_user_id;
  select * into v_def from public.ai_limit_defaults where tier = v_tier;
  select * into v_set from public.finance_settings where id = 1;
  if v_group is not null then
    select * into v_grp from public.ai_group_limits
      where tier = v_tier and quota_group = v_group;
  end if;

  v_reset := coalesce(v_lim.usage_reset_at, '-infinity'::timestamptz);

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
  v_bonus := coalesce((v_credits ->> 'bonus')::integer, 0);
  if v_group is not null then
    v_credit := coalesce((v_credits ->> v_group)::integer, 0);
  end if;

  v_daily     := coalesce(v_lim.daily_request_limit, v_def.daily_request_limit);
  v_monthly   := coalesce(v_lim.monthly_request_limit, v_def.monthly_request_limit);
  v_cap       := coalesce(v_lim.monthly_cost_cap_usd, v_def.monthly_cost_cap_usd);
  v_unlimited := coalesce(v_lim.unlimited, false);
  v_blocked   := coalesce(v_lim.ai_blocked, false);

  -- Gekauftes Guthaben der Funktion zuerst, danach Bonus-Guthaben.
  v_pot_empty := v_monthly is not null and v_used_month >= v_monthly;
  if not v_unlimited and v_billable and v_pot_empty then
    if v_credit > 0 then
      v_use_credit := true; v_credit_grp := v_group;
    elsif v_bonus > 0 then
      v_use_credit := true; v_credit_grp := 'bonus';
    end if;
  end if;

  v_paid_by := case
    when v_unlimited then 'unlimited'
    when v_tier = 'premium' then 'premium'
    when v_use_credit and v_credit_grp = 'bonus' then 'bonus'
    when v_use_credit then 'credit'
    else v_tier
  end;

  -- Kostenbremse: Monatskosten aller Nutzer (null = Altdaten → als unbezahlt gezählt).
  if v_set.free_budget_usd is not null or v_set.total_budget_usd is not null then
    select
      coalesce(sum(cost_usd), 0),
      coalesce(sum(cost_usd) filter (where paid_by is null or paid_by in ('free', 'friends', 'bonus')), 0)
    into v_total_all, v_unpaid_all
    from public.ai_logs
    where created_at >= v_month_start;
  end if;

  v_reason := case
    when v_blocked then 'blocked'
    when v_unlimited then null
    when v_set.total_budget_usd is not null and v_total_all >= v_set.total_budget_usd then 'global_budget'
    when v_paid_by in ('free', 'friends', 'bonus') and v_set.free_budget_usd is not null
         and v_unpaid_all >= v_set.free_budget_usd then 'service_budget'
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
    'paid_by', v_paid_by,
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
    'credit_group', v_credit_grp,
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

-- ── 7. Finanzübersicht für das Admin-Panel ───────────────────────────────────
create function public.admin_get_finance(p_months integer default 12)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz          constant text := 'Europe/Berlin';
  v_month_start timestamptz := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  v_from        timestamptz := (date_trunc('month', now() at time zone v_tz) - make_interval(months => greatest(p_months, 1) - 1)) at time zone v_tz;
  v_set         public.finance_settings%rowtype;
  v_picto_usd   constant numeric := 0.039;
begin
  select * into v_set from public.finance_settings where id = 1;

  return jsonb_build_object(
    'settings', to_jsonb(v_set),
    'pictogram_cost_usd', v_picto_usd,
    'now', now(),
    'month_start', v_month_start,
    'months', coalesce((
      with m as (
        select generate_series(v_from at time zone v_tz, v_month_start at time zone v_tz, interval '1 month') as m_local
      ), b as (
        select m_local, m_local at time zone v_tz as s, (m_local + interval '1 month') at time zone v_tz as e from m
      )
      select jsonb_agg(jsonb_build_object(
        'month', to_char(b.m_local, 'YYYY-MM'),
        'ai_cost_usd', coalesce((select sum(cost_usd) from public.ai_logs l where l.created_at >= b.s and l.created_at < b.e), 0),
        'ai_requests', (select count(*) from public.ai_logs l where l.created_at >= b.s and l.created_at < b.e and l.status = 'success'),
        'ai_cost_by_payer', coalesce((
          select jsonb_object_agg(payer, c) from (
            select coalesce(paid_by, 'unknown') as payer, round(sum(cost_usd), 4) as c
              from public.ai_logs l where l.created_at >= b.s and l.created_at < b.e
             group by 1) x), '{}'::jsonb),
        'pictograms', (select count(*) from public.exercise_pictograms p where p.created_at >= b.s and p.created_at < b.e),
        'revenue_gross_usd', coalesce((select sum(price_usd) from public.revenue_events r
            where r.occurred_at >= b.s and r.occurred_at < b.e and coalesce(r.environment, 'PRODUCTION') = 'PRODUCTION'), 0),
        'revenue_net_usd', coalesce((select sum(net_usd) from public.revenue_events r
            where r.occurred_at >= b.s and r.occurred_at < b.e and coalesce(r.environment, 'PRODUCTION') = 'PRODUCTION'), 0),
        'revenue_by_kind', coalesce((
          select jsonb_object_agg(kind, n) from (
            select kind, round(sum(net_usd), 2) as n from public.revenue_events r
             where r.occurred_at >= b.s and r.occurred_at < b.e and coalesce(r.environment, 'PRODUCTION') = 'PRODUCTION'
             group by 1) x), '{}'::jsonb),
        'sandbox_events', (select count(*) from public.revenue_events r
            where r.occurred_at >= b.s and r.occurred_at < b.e and r.environment = 'SANDBOX')
      ) order by b.m_local desc)
      from b
    ), '[]'::jsonb),
    'cost_by_feature_month', coalesce((
      select jsonb_agg(x order by x.cost_usd desc) from (
        select coalesce(feature, 'unknown') as feature, coalesce(paid_by, 'unknown') as paid_by,
               count(*) as requests, round(sum(cost_usd), 4) as cost_usd
          from public.ai_logs where created_at >= v_month_start and status = 'success'
         group by 1, 2) x), '[]'::jsonb),
    'tiers', jsonb_build_object(
      'premium', (select count(*) from public.profiles where is_premium),
      'friends', (select count(*) from public.profiles where ai_tier = 'friends' and not coalesce(is_premium, false)),
      'free', (select count(*) from public.profiles where ai_tier is null and not coalesce(is_premium, false))
    ),
    'credits_outstanding', coalesce((select jsonb_object_agg(quota_group, s) from (
        select quota_group, sum(balance) as s from public.ai_credits group by 1) x), '{}'::jsonb),
    'referrals', jsonb_build_object(
      'total', (select count(*) from public.referrals),
      'rewarded', (select count(*) from public.referrals where rewarded_at is not null),
      'month', (select count(*) from public.referrals where created_at >= v_month_start),
      'top', coalesce((select jsonb_agg(t) from (
          select r.referrer_id, u.email, count(*) as invited, count(r.rewarded_at) as rewarded
            from public.referrals r join auth.users u on u.id = r.referrer_id
           group by 1, 2 order by 3 desc limit 10) t), '[]'::jsonb)
    ),
    'top_cost_users_month', coalesce((select jsonb_agg(t) from (
        select l.user_id, u.email, count(*) as requests, round(sum(l.cost_usd), 4) as cost_usd
          from public.ai_logs l left join auth.users u on u.id = l.user_id
         where l.created_at >= v_month_start
         group by 1, 2 order by 4 desc nulls last limit 10) t), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_get_finance(integer) from public, anon, authenticated;
grant execute on function public.admin_get_finance(integer) to service_role;

create function public.admin_set_finance_settings(p_settings jsonb, p_admin_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.finance_settings set
    free_budget_usd         = case when p_settings ? 'free_budget_usd' then (p_settings ->> 'free_budget_usd')::numeric else free_budget_usd end,
    total_budget_usd        = case when p_settings ? 'total_budget_usd' then (p_settings ->> 'total_budget_usd')::numeric else total_budget_usd end,
    warn_pct                = coalesce((p_settings ->> 'warn_pct')::integer, warn_pct),
    usd_per_eur             = coalesce((p_settings ->> 'usd_per_eur')::numeric, usd_per_eur),
    fixed_costs             = coalesce(p_settings -> 'fixed_costs', fixed_costs),
    referral_enabled        = coalesce((p_settings ->> 'referral_enabled')::boolean, referral_enabled),
    referral_bonus_new      = coalesce((p_settings ->> 'referral_bonus_new')::integer, referral_bonus_new),
    referral_bonus_referrer = coalesce((p_settings ->> 'referral_bonus_referrer')::integer, referral_bonus_referrer),
    referral_max            = coalesce((p_settings ->> 'referral_max')::integer, referral_max),
    updated_at              = now(),
    updated_by              = p_admin_id
  where id = 1;
end;
$$;
revoke all on function public.admin_set_finance_settings(jsonb, uuid) from public, anon, authenticated;
grant execute on function public.admin_set_finance_settings(jsonb, uuid) to service_role;

/** Admin: Stufe Friends vergeben/entziehen. */
create function public.admin_set_ai_tier(p_user_id uuid, p_tier text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.profiles set ai_tier = nullif(p_tier, 'free') where id = p_user_id;
$$;
revoke all on function public.admin_set_ai_tier(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_set_ai_tier(uuid, text) to service_role;
