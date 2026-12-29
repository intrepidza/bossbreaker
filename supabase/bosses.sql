-- A top ten for each boss: Skarn, Mother Veyra and Orrun. Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Needs leaderboard.sql and replays.sql to have been run before. Safe to run again. It deletes no times: every time saved so far is Skarn's and stays his.

begin;

alter table public.boss_times add column if not exists boss text not null default 'skarn';
alter table public.boss_times drop constraint if exists boss_times_boss_known;
alter table public.boss_times add constraint boss_times_boss_known check (boss in ('skarn', 'veyra', 'orrun'));
create index if not exists boss_times_fastest_each on public.boss_times (boss, time_ms, id);
grant insert (name, time_ms, boss) on public.boss_times to anon; -- id and created_at are still always set by the database

-- As in replays.sql, but the ten fastest are counted among the times of the same boss, and the replay has to be of that boss.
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
  if split_part(p_kind, '-', 1) <> mine.boss then return false; end if;

  select count(*) into ahead from public.boss_times b where b.boss = mine.boss and (b.time_ms, b.id) < (mine.time_ms, mine.id);
  if ahead >= 10 then return false; end if;

  insert into public.boss_replays (time_id, kind, data) values (p_time, p_kind, p_data) on conflict (time_id) do nothing;
  if not found then return false; end if;

  -- whoever has dropped out of a boss's ten fastest keeps the time, not the replay
  delete from public.boss_replays r where r.time_id in (select b.id from public.boss_times b where b.boss = mine.boss)
    and r.time_id not in (select b.id from public.boss_times b where b.boss = mine.boss order by b.time_ms, b.id limit 10);
  return true;
end;
$$;

revoke all on function public.save_replay(bigint, text, text) from public, anon, authenticated;
grant execute on function public.save_replay(bigint, text, text) to anon;

notify pgrst, 'reload schema'; -- so the game can see it at once

commit;
