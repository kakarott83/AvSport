-- Konto-Löschung („Konto löschen" im Profil, Edge Function delete-account)
-- braucht aufräumende Fremdschlüssel: diese Tabellen zeigten mit
-- `on delete no action` auf auth.users, dadurch wäre jedes
-- `auth.admin.deleteUser()` an einer Fremdschlüssel-Verletzung gescheitert.
-- Apple verlangt eine Löschmöglichkeit in der App (Review-Richtlinie 5.1.1(v)),
-- die DSGVO (Art. 17) die Löschung der Daten.
--
-- Nicht umgestellt (bewusst):
--   feedback.user_id, nutrition_cost_logs.user_id, exercise_pictograms.created_by,
--   admin_audit_log.* → bleiben `set null`, die Zeilen werden anonymisiert
--   statt gelöscht (Support-Historie bzw. Kosten-/Audit-Statistik).

do $$
declare
  t record;
  cname text;
begin
  for t in
    select * from (values
      ('ai_logs',          'user_id'),
      ('body_measurements','user_id'),
      ('daily_logs',       'user_id'),
      ('exercise_logs',    'user_id'),
      ('food_logs',        'user_id'),
      ('food_scans',       'user_id'),
      ('user_stats',       'user_id'),
      ('water_intakes',    'user_id'),
      ('workout_plans',    'user_id'),
      ('workouts',         'user_id')
    ) as v(tbl, col)
  loop
    -- bestehenden FK auf auth.users suchen (Name ist je Tabelle unterschiedlich)
    select c.conname into cname
    from pg_constraint c
    join unnest(c.conkey) as k(attnum) on true
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
    where c.contype = 'f'
      and c.conrelid = ('public.' || t.tbl)::regclass
      and c.confrelid = 'auth.users'::regclass
      and a.attname = t.col
    limit 1;

    if cname is not null then
      execute format('alter table public.%I drop constraint %I', t.tbl, cname);
    end if;

    execute format(
      'alter table public.%I add constraint %I foreign key (%I)
         references auth.users(id) on delete cascade',
      t.tbl, t.tbl || '_' || t.col || '_fkey', t.col
    );

    cname := null;
  end loop;
end $$;
