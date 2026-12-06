begin;

create function public.ff_schedule_fixture(
  p_league uuid, p_home text, p_away text, p_kickoff timestamptz
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  new_fixture uuid;
begin
  if caller is null or not exists (
    select 1 from fixture_private.leagues where id = p_league and owner_id = caller
  ) then
    raise exception 'League unavailable' using errcode = '42501';
  end if;
  if p_kickoff is null or not isfinite(p_kickoff) or p_kickoff <= clock_timestamp() then
    raise exception 'Choose a future kickoff' using errcode = '22023';
  end if;
  insert into fixture_private.fixtures(league_id, home_team, away_team, kickoff)
    values (p_league, btrim(p_home), btrim(p_away), p_kickoff)
    returning id into new_fixture;
  return new_fixture;
end;
$$;

revoke all on function public.ff_schedule_fixture(uuid, text, text, timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function public.ff_schedule_fixture(uuid, text, text, timestamptz)
  to authenticated;

commit;
