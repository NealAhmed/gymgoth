-- Messages already folded into the coach's long-term memory (see lib/ai/memory.ts)
alter table chat_messages add column if not exists compacted boolean not null default false;

-- Permanent facts the coach remembers about the user (promoted from chat; the user can view and delete them)
create table coach_memories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  fact       text not null check (length(fact) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on coach_memories (user_id, created_at);

-- Running summary of older conversations, so the chat never "forgets" what was talked about
create table coach_state (
  user_id    uuid primary key references auth.users on delete cascade,
  summary    text not null default '',
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['coach_memories', 'coach_state'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "owner_all" on %I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
