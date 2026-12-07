begin;
create function public.ff_standings(p_league uuid)
returns table (place bigint, player_id uuid, display_name text, points bigint, exact_picks bigint)
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or not exists (
    select 1 from fixture_private.members where league_id = p_league and user_id = caller
  ) then
    raise exception 'League unavailable' using errcode = '42501';
  end if;
  return query
    with totals as (
      select m.user_id, m.display_name as player_name,
        sum(case
          when r.fixture_id is null then 0
          when (p.home_goals, p.away_goals) = (r.home_goals, r.away_goals) then 3
          when sign(p.home_goals - p.away_goals) = sign(r.home_goals - r.away_goals) then 1
          else 0 end) as total_points,
        count(*) filter (where (p.home_goals, p.away_goals) = (r.home_goals, r.away_goals)) as total_exact
      from fixture_private.members m
      left join fixture_private.picks p on p.league_id = m.league_id and p.user_id = m.user_id
      left join fixture_private.results r on r.league_id = p.league_id and r.fixture_id = p.fixture_id
      where m.league_id = p_league
      group by m.user_id, m.display_name
    )
    select rank() over (order by t.total_points desc, t.total_exact desc),
      t.user_id, t.player_name, t.total_points, t.total_exact
    from totals t order by t.total_points desc, t.total_exact desc, t.user_id;
end;
$$;
revoke all on function public.ff_standings(uuid) from public, anon, authenticated, service_role;
grant execute on function public.ff_standings(uuid) to authenticated;
commit;
