-- Protein-Ring auf der Uhr (wie im App-Dashboard): Proteinziel rechnet nur die App.
alter table public.watch_goals
  add column protein_goal_g integer check (protein_goal_g is null or protein_goal_g between 0 and 1000);
