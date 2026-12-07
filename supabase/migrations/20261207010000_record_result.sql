begin;

create table fixture_private.results (
  league_id uuid not null,
  fixture_id uuid not null,
  home_goals smallint not null check (home_goals between 0 and 99),
  away_goals smallint not null check (away_goals between 0 and 99),
  revision integer not null check (revision > 0),
  primary key (league_id, fixture_id),
  foreign key (league_id, fixture_id)
    references fixture_private.fixtures(league_id, id) on delete cascade
);
alter table fixture_private.results enable row level security;
revoke all on fixture_private.results from public, anon, authenticated, service_role;

create function public.ff_record_result(
  p_league uuid, p_fixture uuid, p_home integer, p_away integer, p_expected integer
) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  starts_at timestamptz;
  current_revision integer;
begin
  if caller is null or not exists (
    select 1 from fixture_private.leagues where id = p_league and owner_id = caller
  ) then
    raise exception 'League unavailable' using errcode = '42501';
  end if;
  if p_home is null or p_away is null or p_home not between 0 and 99
     or p_away not between 0 and 99 or p_expected is null or p_expected < 0 then
    raise exception 'Invalid result or revision' using errcode = '22023';
  end if;
  select kickoff into starts_at from fixture_private.fixtures
    where league_id = p_league and id = p_fixture for update;
  if not found then
    raise exception 'Fixture unavailable' using errcode = '42501';
  end if;
  if clock_timestamp() < starts_at then
    raise exception 'Fixture has not kicked off' using errcode = '22023';
  end if;
  select revision into current_revision from fixture_private.results
    where league_id = p_league and fixture_id = p_fixture;
  if coalesce(current_revision, 0) <> p_expected then
    raise exception 'Result changed; reload before editing' using errcode = '40001';
  end if;
  insert into fixture_private.results values (p_league, p_fixture, p_home, p_away, p_expected + 1)
    on conflict (league_id, fixture_id) do update
      set home_goals = excluded.home_goals, away_goals = excluded.away_goals,
          revision = excluded.revision;
  return p_expected + 1;
end;
$$;

revoke all on function public.ff_record_result(uuid, uuid, integer, integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.ff_record_result(uuid, uuid, integer, integer, integer)
  to authenticated;
commit;
