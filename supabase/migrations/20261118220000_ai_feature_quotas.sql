-- Kontingente pro KI-Funktion statt eines gemeinsamen Anfragezählers.
--
-- Grund: die Kosten je Aufruf gehen laut ai_logs um den Faktor 30 auseinander
-- (Foto-Scan ~$0,0004, Speiseplan ~$0,0121, max $0,025). Ein gemeinsamer
-- Zähler bestraft damit das billige Alltagsfeature (Essen scannen) und
-- verschenkt das teure. Gezählt wird deshalb pro Gruppe:
--
--   scan          – food_photo, food_text, nutrition_fallback  → Tageslimit
--   training_plan – training_plan                              → Monatslimit
--   meal_plan     – meal_plan                                  → Monatslimit
--   (null)        – alles andere (z. B. exercise_detail) läuft nur gegen die
--                   globalen Limits in ai_limit_defaults / user_limits
--
-- Die globalen Limits (Tag, Monat, Kosten-Deckel) bleiben als Sicherheitsnetz
-- bestehen und greifen weiterhin zuerst.
--
-- Wie alles rund um die Limits: nur für service_role erreichbar, die Werte
-- sind Daten (im Admin-Panel änderbar), nicht Code.

-- ── Feature → Kontingent-Gruppe ────────────────────────────────────────────

create or replace function public.ai_feature_group(p_feature text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_feature
    when 'food_photo'         then 'scan'
    when 'food_text'          then 'scan'
    when 'nutrition_fallback' then 'scan'
    when 'training_plan'      then 'training_plan'
    when 'meal_plan'          then 'meal_plan'
    else null
  end;
$$;

-- ── Limits je Tarif und Gruppe ─────────────────────────────────────────────

create table if not exists public.ai_group_limits (
  tier          text    not null check (tier in ('free', 'premium')),
  quota_group   text    not null check (quota_group in ('scan', 'training_plan', 'meal_plan')),
  daily_limit   integer check (daily_limit >= 0),
  monthly_limit integer check (monthly_limit >= 0),
  updated_at    timestamptz not null default now(),
  primary key (tier, quota_group)
);
alter table public.ai_group_limits enable row level security;
revoke all on public.ai_group_limits from anon, authenticated;

-- Free: das Alltagsfeature bleibt nutzbar, die teuren sind zum Anfüttern da.
-- Premium: Scannen praktisch unbegrenzt (Fair-Use), 4 Pläne je Monat.
insert into public.ai_group_limits (tier, quota_group, daily_limit, monthly_limit) values
  ('free',    'scan',           5,    null),
  ('free',    'training_plan',  null, 1),
  ('free',    'meal_plan',      null, 1),
  ('premium', 'scan',           50,   null),
  ('premium', 'training_plan',  null, 4),
  ('premium', 'meal_plan',      null, 4)
on conflict (tier, quota_group) do nothing;

-- ── Quota-Prüfung mit optionalem Feature ───────────────────────────────────
-- Die alte 1-argumentige Fassung muss weg, sonst wäre der Aufruf mit einem
-- Argument gegenüber der neuen Variante mit Default-Parameter nicht eindeutig.
-- admin_list_user_usage() / admin_get_user_usage() rufen weiterhin mit einem
-- Argument auf und bekommen dann die Sicht ohne Feature-Kontingent.

drop function if exists public.ai_quota_status(uuid);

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
  v_tier        text;
  v_lim         public.user_limits%rowtype;
  v_def         public.ai_limit_defaults%rowtype;
  v_grp         public.ai_group_limits%rowtype;
  v_group       text := public.ai_feature_group(p_feature);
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
  v_reason      text;
begin
  select coalesce(p.is_premium, false) into v_premium from public.profiles p where p.id = p_user_id;
  v_premium := coalesce(v_premium, false);
  v_tier := case when v_premium then 'premium' else 'free' end;

  select * into v_lim from public.user_limits where user_id = p_user_id;
  select * into v_def from public.ai_limit_defaults where tier = v_tier;
  if v_group is not null then
    select * into v_grp from public.ai_group_limits
      where tier = v_tier and quota_group = v_group;
  end if;

  v_reset := coalesce(v_lim.usage_reset_at, '-infinity'::timestamptz);

  select
    count(*) filter (where created_at >= greatest(v_day_start, v_reset)),
    count(*) filter (where created_at >= greatest(v_month_start, v_reset)),
    coalesce(sum(cost_usd) filter (where created_at >= greatest(v_month_start, v_reset)), 0),
    count(*) filter (
      where created_at >= greatest(v_day_start, v_reset)
        and v_group is not null
        and public.ai_feature_group(feature) = v_group
    ),
    count(*) filter (
      where created_at >= greatest(v_month_start, v_reset)
        and v_group is not null
        and public.ai_feature_group(feature) = v_group
    )
  into v_used_today, v_used_month, v_cost_month, v_grp_today, v_grp_month
  from public.ai_logs
  where user_id = p_user_id and status = 'success' and created_at >= v_month_start;

  v_daily     := coalesce(v_lim.daily_request_limit, v_def.daily_request_limit);
  v_monthly   := coalesce(v_lim.monthly_request_limit, v_def.monthly_request_limit);
  v_cap       := coalesce(v_lim.monthly_cost_cap_usd, v_def.monthly_cost_cap_usd);
  v_unlimited := coalesce(v_lim.unlimited, false);
  v_blocked   := coalesce(v_lim.ai_blocked, false);

  -- Reihenfolge: Sperre, dann die globalen Netze, dann das Feature-Kontingent.
  v_reason := case
    when v_blocked then 'blocked'
    when v_unlimited then null
    when v_daily is not null and v_used_today >= v_daily then 'daily_limit'
    when v_monthly is not null and v_used_month >= v_monthly then 'monthly_limit'
    when v_cap is not null and v_cost_month >= v_cap then 'monthly_cost_cap'
    when v_grp.daily_limit is not null and v_grp_today >= v_grp.daily_limit then 'feature_daily_limit'
    when v_grp.monthly_limit is not null and v_grp_month >= v_grp.monthly_limit then 'feature_monthly_limit'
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
    'monthly_cost_cap_usd', v_cap,
    'has_override', v_lim.user_id is not null,
    'usage_reset_at', v_lim.usage_reset_at,
    'daily_resets_at', (date_trunc('day', now() at time zone v_tz) + interval '1 day') at time zone v_tz,
    'monthly_resets_at', (date_trunc('month', now() at time zone v_tz) + interval '1 month') at time zone v_tz,
    -- Feature-Kontingent (null, wenn das Feature keiner Gruppe zugeordnet ist)
    'feature', p_feature,
    'feature_group', v_group,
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

-- ── Admin: Kontingente lesen und setzen ────────────────────────────────────

create or replace function public.admin_get_group_limits()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(to_jsonb(g) order by g.tier, g.quota_group), '[]'::jsonb)
  from public.ai_group_limits g;
$$;
revoke all on function public.admin_get_group_limits() from public, anon, authenticated;
grant execute on function public.admin_get_group_limits() to service_role;

create or replace function public.admin_set_group_limits(
  p_tier text,
  p_quota_group text,
  p_daily_limit integer,
  p_monthly_limit integer
)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into public.ai_group_limits (tier, quota_group, daily_limit, monthly_limit, updated_at)
  values (p_tier, p_quota_group, p_daily_limit, p_monthly_limit, now())
  on conflict (tier, quota_group) do update set
    daily_limit   = excluded.daily_limit,
    monthly_limit = excluded.monthly_limit,
    updated_at    = now();
$$;
revoke all on function public.admin_set_group_limits(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_set_group_limits(text, text, integer, integer) to service_role;
