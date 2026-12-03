-- Health companion: initial schema
-- Every table carries user_id so Row-Level Security is a simple "owner only" rule.

create extension if not exists pgcrypto;

-- ---------- enums ----------
create type goal_type as enum ('lose', 'maintain', 'gain');
create type ai_provider as enum ('claude', 'gemini');
create type avatar_mood as enum ('happy', 'proud', 'neutral', 'concerned', 'disappointed', 'excited');
create type meal_status as enum ('draft', 'confirmed');
create type workout_type as enum ('gym', 'run', 'walk', 'cycle', 'swim', 'sport', 'yoga', 'other');

-- ---------- profiles ----------
create table profiles (
  user_id        uuid primary key references auth.users on delete cascade,
  display_name   text,
  height_cm      numeric(5,1),
  birth_year     int,
  sex            text check (sex in ('male', 'female', 'other')),
  goal           goal_type not null default 'maintain',
  target_weight_kg numeric(5,1),
  kcal_target    int,
  protein_target_g int,
  weight_unit    text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  timezone       text not null default 'UTC',
  ai_provider    ai_provider not null default 'gemini',
  ai_compare     boolean not null default false,
  onboarded_at   timestamptz,
  created_at     timestamptz not null default now()
);

-- auto-create a profile row for each new auth user
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function handle_new_user();

-- ---------- avatar ----------
create table avatars (
  user_id         uuid primary key references auth.users on delete cascade,
  name            text not null default 'Coach',
  description     text not null,            -- the user's own words
  personality     text,                      -- tone for the AI coach
  style_prompt    text,                      -- prompt actually sent to Scenario
  portrait_path   text,                      -- storage path in 'avatars' bucket
  portrait_asset_id text,                    -- Scenario asset id (reference for moods)
  moods           jsonb not null default '{}'::jsonb,  -- { happy: "<storage path>", ... }
  candidates      jsonb not null default '[]'::jsonb,  -- [{assetId, url}] portrait options
  status          text not null default 'draft',      -- draft | portraits_ready | moods_pending | ready | error
  error           text,
  updated_at      timestamptz not null default now()
);

-- ---------- days ----------
create table days (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  date       date not null,
  locked_at  timestamptz,
  advice     text,
  mood       avatar_mood,
  summary    jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

-- ---------- workouts ----------
create table workouts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users on delete cascade,
  day_id          uuid not null references days on delete cascade,
  type            workout_type not null default 'gym',
  name            text not null,
  duration_min    int,
  intensity       int check (intensity between 1 and 5),
  distance_km     numeric(6,2),
  est_kcal_burned int,
  notes           text,
  created_at      timestamptz not null default now()
);
create index on workouts (day_id);

create table workout_sets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  workout_id uuid not null references workouts on delete cascade,
  exercise   text not null,
  set_no     int not null,
  reps       int,
  weight     numeric(6,2),
  unit       text not null default 'kg'
);
create index on workout_sets (workout_id);

-- ---------- meals ----------
create table meals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  day_id      uuid not null references days on delete cascade,
  meal_type   text not null default 'snack' check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  description text,
  photo_path  text,
  total_kcal  int not null default 0,
  protein_g   numeric(6,1) not null default 0,
  carbs_g     numeric(6,1) not null default 0,
  fat_g       numeric(6,1) not null default 0,
  status      meal_status not null default 'draft',
  ai_provider ai_provider,
  ai_notes    text,
  created_at  timestamptz not null default now()
);
create index on meals (day_id);

create table meal_items (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users on delete cascade,
  meal_id   uuid not null references meals on delete cascade,
  name      text not null,
  quantity  numeric(8,2),
  unit      text,
  kcal      int not null default 0,
  protein_g numeric(6,1) not null default 0,
  carbs_g   numeric(6,1) not null default 0,
  fat_g     numeric(6,1) not null default 0,
  source    text not null default 'ai' check (source in ('ai', 'user_edit'))
);
create index on meal_items (meal_id);

-- ---------- weights ----------
create table weights (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  date       date not null,
  weight_kg  numeric(5,2) not null check (weight_kg > 20 and weight_kg < 400),
  body_fat_pct numeric(4,1),
  source     text not null default 'manual',   -- manual | scale:<vendor>
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

-- ---------- chat ----------
create table chat_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  meal_id     uuid references meals on delete cascade,
  context     text not null default 'meal' check (context in ('meal', 'coach', 'onboarding')),
  role        text not null check (role in ('user', 'assistant')),
  content     text not null,
  attachments jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);
create index on chat_messages (meal_id, created_at);

-- ---------- weekly reports ----------
create table weekly_reports (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  week_start date not null,           -- Monday of the reported week
  content    text not null,
  stats      jsonb not null,
  mood       avatar_mood,
  seen_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);

-- ---------- Row-Level Security: owner only ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','avatars','days','workouts','workout_sets','meals',
                           'meal_items','weights','chat_messages','weekly_reports']
  loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "owner_all" on %I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ---------- locked days are read-only ----------
create function day_is_locked(p_day_id uuid) returns boolean
language sql stable as $$ select locked_at is not null from days where id = p_day_id $$;

create function guard_locked_day() returns trigger
language plpgsql as $$
declare v_day uuid;
begin
  if tg_table_name in ('workouts', 'meals') then
    v_day := coalesce(new.day_id, old.day_id);
  elsif tg_table_name = 'workout_sets' then
    select day_id into v_day from workouts where id = coalesce(new.workout_id, old.workout_id);
  elsif tg_table_name = 'meal_items' then
    select day_id into v_day from meals where id = coalesce(new.meal_id, old.meal_id);
  end if;
  if v_day is not null and day_is_locked(v_day) then
    raise exception 'This day is locked and can no longer be edited' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

create trigger guard_workouts     before insert or update or delete on workouts     for each row execute function guard_locked_day();
create trigger guard_workout_sets before insert or update or delete on workout_sets for each row execute function guard_locked_day();
create trigger guard_meals        before insert or update or delete on meals        for each row execute function guard_locked_day();
create trigger guard_meal_items   before insert or update or delete on meal_items   for each row execute function guard_locked_day();

create function guard_locked_weight() returns trigger
language plpgsql as $$
begin
  if exists (select 1 from days d where d.user_id = coalesce(new.user_id, old.user_id)
             and d.date = coalesce(new.date, old.date) and d.locked_at is not null) then
    raise exception 'This day is locked and can no longer be edited' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

create trigger guard_weights before insert or update or delete on weights
  for each row execute function guard_locked_weight();

-- ---------- storage ----------
insert into storage.buckets (id, name, public)
values ('meal-photos', 'meal-photos', false), ('avatars', 'avatars', false)
on conflict (id) do nothing;

-- files live under "<user_id>/..." so the first folder must be the caller's id
create policy "own_files_select" on storage.objects for select to authenticated
  using (bucket_id in ('meal-photos','avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own_files_insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('meal-photos','avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own_files_update" on storage.objects for update to authenticated
  using (bucket_id in ('meal-photos','avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own_files_delete" on storage.objects for delete to authenticated
  using (bucket_id in ('meal-photos','avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
