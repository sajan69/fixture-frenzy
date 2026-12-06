begin;

create function public.ff_read_fixtures(p_league uuid, p_offset integer default 0)
returns table (
  fixture_id uuid, home_team text, away_team text, kickoff timestamptz,
  locked boolean, pick_home smallint, pick_away smallint
)
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  read_at timestamptz := statement_timestamp();
begin
  if caller is null or not exists (
    select 1 from fixture_private.members where league_id = p_league and user_id = caller
  ) then
    raise exception 'League unavailable' using errcode = '42501';
  end if;
  if p_offset is null or p_offset not between 0 and 10000 then
    raise exception 'Invalid page offset' using errcode = '22023';
  end if;
  return query
    select f.id, f.home_team, f.away_team, f.kickoff, read_at >= f.kickoff,
      p.home_goals, p.away_goals
    from fixture_private.fixtures f
    left join fixture_private.picks p
      on p.league_id = f.league_id and p.fixture_id = f.id and p.user_id = caller
    where f.league_id = p_league
    order by f.kickoff, f.id
    limit 100 offset p_offset;
end;
$$;

revoke all on function public.ff_read_fixtures(uuid, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.ff_read_fixtures(uuid, integer) to authenticated;

commit;
