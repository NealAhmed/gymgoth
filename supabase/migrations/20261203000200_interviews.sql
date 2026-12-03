-- Onboarding interview answers + gym interview + AI workout plans

alter table profiles add column if not exists motivation text;   -- "what's driving this", in the user's words

-- What training setup the user has (from the gym interview)
create table gym_profiles (
  user_id        uuid primary key references auth.users on delete cascade,
  setting        text not null,                 -- commercial | home | hotel | bodyweight
  equipment      text[] not null default '{}',  -- e.g. {barbell, dumbbells, cables, machines, ...}
  days_per_week  int,
  session_min    int,
  experience     text,                          -- beginner | intermediate | advanced
  limitations    text,                          -- injuries or things to avoid
  preferences    text,                          -- likes/dislikes, focus areas
  updated_at     timestamptz not null default now()
);

-- Workouts the coach planned (one current plan per day; logging copies it into workouts)
create table workout_plans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  date       date not null,
  request    text,
  plan       jsonb not null,
  model      text,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

do $$
declare t text;
begin
  foreach t in array array['gym_profiles', 'workout_plans'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "owner_all" on %I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
