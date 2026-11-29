-- watch-api auch für Apple Watch (und später Wear OS): Das iPhone holt sich den
-- Uhr-Token direkt (pair_direct, ohne Code) und reicht ihn per WatchConnectivity
-- an die Watch weiter.
alter table public.watch_links drop constraint watch_links_platform_check;
alter table public.watch_links add constraint watch_links_platform_check
  check (platform in ('garmin', 'apple', 'wearos'));
