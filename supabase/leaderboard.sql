-- Fastest Skarn kills. Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- The game uses the public (publishable) key, so these rules are the only thing protecting the table:
-- visitors can read times and add one, and cannot change or delete anything.

create table if not exists public.boss_times (
  id         bigint generated always as identity primary key,
  name       text        not null check (char_length(btrim(name)) between 1 and 20),
  time_ms    integer     not null check (time_ms between 15000 and 3600000), -- 15 seconds to 1 hour
  created_at timestamptz not null default now()
);

create index if not exists boss_times_fastest on public.boss_times (time_ms, id);

alter table public.boss_times enable row level security;

drop policy if exists "anyone can read times" on public.boss_times;
create policy "anyone can read times" on public.boss_times for select to anon using (true);

drop policy if exists "anyone can add a time" on public.boss_times;
create policy "anyone can add a time" on public.boss_times for insert to anon with check (true);

revoke all on public.boss_times from anon, authenticated;
grant select on public.boss_times to anon;
grant insert (name, time_ms) on public.boss_times to anon; -- id and created_at are always set by the database
