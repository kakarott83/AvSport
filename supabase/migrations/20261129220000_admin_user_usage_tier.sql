-- Admin-Panel → Nutzer-Detail: Stufe (ai_tier), Einladung und „wer bezahlt“ je Anfrage.
create or replace function public.admin_get_user_usage(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'user', (
      select jsonb_build_object(
        'user_id', u.id,
        'email', u.email,
        'signed_up_at', u.created_at,
        'last_sign_in_at', u.last_sign_in_at,
        'banned_until', u.banned_until,
        'is_premium', coalesce(p.is_premium, false),
        'premium_product', p.premium_product,
        'premium_until', p.premium_until,
        'ai_tier', p.ai_tier,
        'referral_code', p.referral_code,
        'referred_by', (select ru.email from public.referrals r join auth.users ru on ru.id = r.referrer_id where r.referred_id = u.id),
        'invited', (select count(*) from public.referrals r where r.referrer_id = u.id)
      )
      from auth.users u left join public.profiles p on p.id = u.id
      where u.id = p_user_id
    ),
    'overrides', (select to_jsonb(ul) from public.user_limits ul where ul.user_id = p_user_id),
    'quota', public.ai_quota_status(p_user_id),
    'daily', (
      select coalesce(jsonb_agg(d order by d.day), '[]'::jsonb) from (
        select
          (l.created_at at time zone 'Europe/Berlin')::date as day,
          count(*) filter (where l.status = 'success') as requests,
          count(*) filter (where l.status = 'error') as errors,
          round(coalesce(sum(l.cost_usd), 0), 4) as cost_usd
        from public.ai_logs l
        where l.user_id = p_user_id and l.created_at >= now() - interval '30 days'
        group by 1
      ) d
    ),
    'by_feature', (
      select coalesce(jsonb_agg(f order by f.requests desc), '[]'::jsonb) from (
        select
          coalesce(l.feature, 'unbekannt') as feature,
          count(*) as requests,
          round(coalesce(sum(l.cost_usd), 0), 4) as cost_usd
        from public.ai_logs l
        where l.user_id = p_user_id
          and l.status = 'success'
          and l.created_at >= date_trunc('month', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin'
        group by 1
      ) f
    ),
    'recent', (
      select coalesce(jsonb_agg(r order by r.created_at desc), '[]'::jsonb) from (
        select l.created_at, l.feature, l.status, l.model, l.total_tokens, l.paid_by,
               round(l.cost_usd, 6) as cost_usd, l.error_message
        from public.ai_logs l
        where l.user_id = p_user_id
        order by l.created_at desc
        limit 30
      ) r
    )
  );
$$;
