begin;

create function public.ff_save_pick(
  p_league uuid, p_fixture uuid, p_home integer, p_away integer
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  deadline timestamptz;
begin
  if caller is null or not exists (
    select 1 from fixture_private.members
      where league_id = p_league and user_id = caller
  ) then
    raise exception 'Fixture unavailable' using errcode = '42501';
  end if;

  if p_home is null or p_away is null
     or p_home not between 0 and 99 or p_away not between 0 and 99 then
    raise exception 'Enter goals from 0 to 99' using errcode = '22023';
  end if;

  -- Serialize submissions and schedule changes for this fixture. Check the
  -- live clock after acquiring the lock, so time spent waiting counts.
  select kickoff into deadline
    from fixture_private.fixtures
    where league_id = p_league and id = p_fixture for update;
  if not found then
    raise exception 'Fixture unavailable' using errcode = '42501';
  end if;
  if pg_catalog.clock_timestamp() >= deadline then
    raise exception 'Predictions closed at kickoff' using errcode = 'P0001';
  end if;

  insert into fixture_private.picks(league_id, fixture_id, user_id, home_goals, away_goals)
  values (p_league, p_fixture, caller, p_home, p_away)
  on conflict (league_id, fixture_id, user_id) do update
    set home_goals = excluded.home_goals, away_goals = excluded.away_goals;
end;
$$;

revoke all on function public.ff_save_pick(uuid, uuid, integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.ff_save_pick(uuid, uuid, integer, integer) to authenticated;

commit;
