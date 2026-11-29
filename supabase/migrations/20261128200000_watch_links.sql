-- Uhren ohne eigene Handy-Brücke (zuerst Garmin Connect IQ) sprechen direkt
-- mit der Edge Function watch-api. Gekoppelt wird per Code: Die Uhr holt sich
-- einen geheimen Token + kurzen Code (pair_start), der Nutzer gibt den Code in
-- der App ein (pair_claim), ab dann gehört der Token zu seinem Konto.
--
-- Der Token liegt nur auf der Uhr; hier steht nur sein SHA-256-Hash.

create table public.watch_links (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references auth.users(id) on delete cascade, -- null bis zur Kopplung
  platform        text not null check (platform in ('garmin')),
  token_hash      text not null unique,
  pair_code       text unique,          -- null nach der Kopplung
  pair_expires_at timestamptz,
  device_name     text,
  created_at      timestamptz not null default now(),
  claimed_at      timestamptz,
  last_seen_at    timestamptz
);

create index watch_links_user_idx on public.watch_links (user_id);

alter table public.watch_links enable row level security;

-- Nutzer sehen und entfernen ihre gekoppelten Uhren; Anlegen/Koppeln nur über
-- die Edge Function (service_role).
create policy watch_links_owner_select on public.watch_links
  for select to authenticated using (auth.uid() = user_id);
create policy watch_links_owner_delete on public.watch_links
  for delete to authenticated using (auth.uid() = user_id);

-- Tagesziele, die nur die App berechnet (useCalorieGoal, calculateWaterGoal) —
-- die Uhr bekommt sie über watch-api.
create table public.watch_goals (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  kcal_goal     integer check (kcal_goal is null or kcal_goal between 0 and 20000),
  water_goal_ml integer check (water_goal_ml is null or water_goal_ml between 0 and 20000),
  updated_at    timestamptz not null default now()
);

alter table public.watch_goals enable row level security;

create policy watch_goals_owner_select on public.watch_goals
  for select to authenticated using (auth.uid() = user_id);
create policy watch_goals_owner_insert on public.watch_goals
  for insert to authenticated with check (auth.uid() = user_id);
create policy watch_goals_owner_update on public.watch_goals
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
