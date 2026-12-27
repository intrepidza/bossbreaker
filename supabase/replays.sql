-- Replays of the ten fastest Skarn kills. Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Needs leaderboard.sql to have been run before. Safe to run again: it changes no times and deletes no times.
-- Visitors can read replays, and can only add one through save_replay() below, which decides whether it is allowed.

begin;

create table if not exists public.boss_replays (
  time_id    bigint      primary key references public.boss_times (id) on delete cascade, -- delete a time in the dashboard and its replay goes too
  kind       text        not null check (kind ~ '^[a-z0-9-]{1,40}$'),                     -- which version of the game can play it
  data       text        not null check (char_length(data) between 100 and 6000000),      -- the file, as base64: at most about 4.5 MB
  created_at timestamptz not null default now()
);

alter table public.boss_replays enable row level security;

drop policy if exists "anyone can watch replays" on public.boss_replays;
create policy "anyone can watch replays" on public.boss_replays for select to anon using (true);

revoke all on public.boss_replays from anon, authenticated;
grant select on public.boss_replays to anon; -- no insert, update or delete

-- Adds a replay to a time that was saved in the last 15 minutes, is among the ten fastest and has none yet. True if it was kept.
create or replace function public.save_replay(p_time bigint, p_kind text, p_data text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  mine  public.boss_times;
  ahead integer;
begin
  if p_time is null or p_kind is null or p_data is null or char_length(p_data) > 6000000 or p_data !~ '^H4sI[A-Za-z0-9+/]+={0,2}$' then
    return false; -- not a squeezed file
  end if;
  perform pg_advisory_xact_lock(730145); -- one at a time

  select * into mine from public.boss_times b where b.id = p_time and b.created_at > now() - interval '15 minutes';
  if not found then return false; end if;

  select count(*) into ahead from public.boss_times b where (b.time_ms, b.id) < (mine.time_ms, mine.id);
  if ahead >= 10 then return false; end if;

  insert into public.boss_replays (time_id, kind, data) values (p_time, p_kind, p_data) on conflict (time_id) do nothing;
  if not found then return false; end if;

  -- whoever has dropped out of the ten fastest keeps the time, not the replay
  delete from public.boss_replays r where r.time_id not in (select b.id from public.boss_times b order by b.time_ms, b.id limit 10);
  return true;
end;
$$;

revoke all on function public.save_replay(bigint, text, text) from public, anon, authenticated;
grant execute on function public.save_replay(bigint, text, text) to anon;

notify pgrst, 'reload schema'; -- so the game can see it at once

commit;
