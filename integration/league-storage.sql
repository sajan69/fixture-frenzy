-- Minimal Supabase role and identity stand-ins for the PostgreSQL-only test.
create role anon;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key);
\ir ../supabase/migrations/20261206010000_league_storage.sql

do $$
declare
  player uuid := gen_random_uuid();
  first_league uuid;
  second_league uuid;
  match_id uuid;
begin
  insert into auth.users values (player);
  insert into fixture_private.leagues(name, owner_id)
    values ('First league', player) returning id into first_league;
  insert into fixture_private.leagues(name, owner_id)
    values ('Second league', player) returning id into second_league;
  insert into fixture_private.members values (first_league, player, 'Player');
  insert into fixture_private.fixtures(league_id, home_team, away_team, kickoff)
    values (second_league, 'East Vale', 'West Pier', now() + interval '1 hour')
    returning id into match_id;
  begin
    insert into fixture_private.picks values (second_league, match_id, player, 2, 0);
    raise exception 'Pick accepted without membership';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into fixture_private.picks values (first_league, match_id, player, 2, 0);
    raise exception 'Pick accepted against another league fixture';
  exception when foreign_key_violation then null;
  end;
  insert into fixture_private.members values (second_league, player, 'Player');
  insert into fixture_private.picks values (second_league, match_id, player, 2, 0);
  begin
    update fixture_private.picks set home_goals = 100;
    raise exception 'Out of range score accepted';
  exception when check_violation then null;
  end;
  if has_schema_privilege('authenticated', 'fixture_private', 'usage')
     or has_schema_privilege('anon', 'fixture_private', 'usage') then
    raise exception 'Client role can access private schema';
  end if;
end $$;

create role service_role;
create function auth.uid() returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
\ir ../supabase/migrations/20261206070000_save_pick.sql

do $$
declare
  member_id uuid := gen_random_uuid();
  outsider_id uuid := gen_random_uuid();
  league uuid;
  open_fixture uuid;
  closed_fixture uuid;
begin
  insert into auth.users values (member_id), (outsider_id);
  insert into fixture_private.leagues(name, owner_id)
    values ('Kickoff checks', member_id) returning id into league;
  insert into fixture_private.members values (league, member_id, 'Member');
  insert into fixture_private.fixtures(league_id, home_team, away_team, kickoff)
    values (league, 'Harbour City', 'Northbank', now() + interval '1 hour')
    returning id into open_fixture;
  insert into fixture_private.fixtures(league_id, home_team, away_team, kickoff)
    values (league, 'East Vale', 'West Pier', now() - interval '1 hour')
    returning id into closed_fixture;

  set local role anon;
  begin
    perform public.ff_save_pick(league, open_fixture, 2, 1);
    raise exception 'Anonymous call accepted';
  exception when insufficient_privilege then null;
  end;

  set local role authenticated;
  perform set_config('request.jwt.claim.sub', outsider_id::text, true);
  begin
    perform public.ff_save_pick(league, open_fixture, 2, 1);
    raise exception 'Outsider call accepted';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', member_id::text, true);
  perform public.ff_save_pick(league, open_fixture, 2, 1);
  perform public.ff_save_pick(league, open_fixture, 3, 1);
  begin
    perform public.ff_save_pick(league, open_fixture, null, 1);
    raise exception 'Invalid pick accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.ff_save_pick(league, closed_fixture, 2, 1);
    raise exception 'Late pick accepted' using errcode = 'XX000';
  exception when raise_exception then null;
  end;

  reset role;
  if (select count(*) from fixture_private.picks where league_id = league) <> 1
     or not exists (
       select 1 from fixture_private.picks
         where league_id = league and fixture_id = open_fixture
           and user_id = member_id and home_goals = 3 and away_goals = 1
     ) then
    raise exception 'Unexpected persisted picks';
  end if;
end $$;

\ir ../supabase/migrations/20261206130000_create_league.sql

do $$
declare
  player uuid := gen_random_uuid();
  league uuid;
begin
  insert into auth.users values (player);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', player::text, true);
  begin
    perform public.ff_create_league('Must roll back', '');
    raise exception 'Empty display name accepted';
  exception when check_violation then null;
  end;
  league := public.ff_create_league(' Weekend Club ', ' Captain ');
  reset role;
  if not exists (
    select 1 from fixture_private.leagues l
    join fixture_private.members m on m.league_id = l.id and m.user_id = l.owner_id
    where l.id = league and l.owner_id = player and l.name = 'Weekend Club'
      and m.display_name = 'Captain'
  ) or exists (select 1 from fixture_private.leagues where name = 'Must roll back') then
    raise exception 'League and owner membership must be created together';
  end if;
end $$;

\ir ../supabase/migrations/20261206130100_league_invites.sql

do $$
declare
  captain uuid := gen_random_uuid();
  guest uuid := gen_random_uuid();
  league uuid;
  token uuid;
  expired uuid := gen_random_uuid();
begin
  insert into auth.users values (captain), (guest);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', captain::text, true);
  league := public.ff_create_league('Invite test', 'Captain');
  token := public.ff_issue_invite(league);
  reset role;
  insert into fixture_private.invites values (
    sha256(uuid_send(expired)), league, clock_timestamp() - interval '1 second'
  );
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', guest::text, true);
  begin
    perform public.ff_issue_invite(league);
    raise exception 'Non-owner issued an invite';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.ff_join_league(expired, 'Guest');
    raise exception 'Expired invite accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.ff_join_league(token, '');
    raise exception 'Invalid name accepted';
  exception when check_violation then null;
  end;
  if public.ff_join_league(token, 'Guest') is distinct from league then
    raise exception 'Joined the wrong league';
  end if;
  begin
    perform public.ff_join_league(token, 'Guest');
    raise exception 'Consumed invite accepted';
  exception when invalid_parameter_value then null;
  end;
  reset role;
  if not exists (select 1 from fixture_private.members
    where league_id = league and user_id = guest and display_name = 'Guest') then
    raise exception 'Membership was not recorded';
  end if;
end $$;

\ir ../supabase/migrations/20261206190000_schedule_fixture.sql

do $$
declare
  owner_id uuid := gen_random_uuid();
  guest_id uuid := gen_random_uuid();
  league uuid;
  fixture uuid;
  kickoff_at timestamptz := clock_timestamp() + interval '1 hour';
begin
  insert into auth.users values (owner_id), (guest_id);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  league := public.ff_create_league('Fixture test', 'Owner');
  fixture := public.ff_schedule_fixture(league, ' Harbour ', ' Valley ', kickoff_at);
  begin
    perform public.ff_schedule_fixture(league, 'A', 'B', now() - interval '1 hour');
    raise exception 'Past kickoff accepted';
  exception when invalid_parameter_value then null;
  end;
  perform set_config('request.jwt.claim.sub', guest_id::text, true);
  begin
    perform public.ff_schedule_fixture(league, 'A', 'B', kickoff_at);
    raise exception 'Non-owner scheduled fixture';
  exception when insufficient_privilege then null;
  end;
  reset role;
  if not exists (
    select 1 from fixture_private.fixtures where league_id = league and id = fixture
      and home_team = 'Harbour' and away_team = 'Valley' and kickoff = kickoff_at
  ) then raise exception 'Scheduled fixture was not saved'; end if;
end $$;

\ir ../supabase/migrations/20261206190100_read_fixtures.sql

do $$
declare
  captain uuid := gen_random_uuid();
  guest uuid := gen_random_uuid();
  league uuid;
  fixture uuid;
  token uuid;
begin
  insert into auth.users values (captain), (guest);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', captain::text, true);
  league := public.ff_create_league('Read test', 'Captain');
  token := public.ff_issue_invite(league);
  fixture := public.ff_schedule_fixture(league, 'A', 'B', now() + interval '1 hour');
  perform public.ff_save_pick(league, fixture, 0, 2);
  if not exists (select 1 from public.ff_read_fixtures(league)
    where fixture_id = fixture and not locked and pick_home = 0 and pick_away = 2) then
    raise exception 'Caller pick missing';
  end if;
  perform set_config('request.jwt.claim.sub', guest::text, true);
  begin
    perform public.ff_read_fixtures(league);
    raise exception 'Outsider read private fixtures';
  exception when insufficient_privilege then null;
  end;
  perform public.ff_join_league(token, 'Guest');
  if not exists (select 1 from public.ff_read_fixtures(league)
    where fixture_id = fixture and pick_home is null and pick_away is null) then
    raise exception 'Another player pick was exposed or fixture was missing';
  end if;
  if exists (select 1 from public.ff_read_fixtures(league, 1)) then
    raise exception 'Offset did not advance';
  end if;
  reset role;
end $$;

\ir ../supabase/migrations/20261207010000_record_result.sql

do $$
declare
  captain uuid := gen_random_uuid();
  guest uuid := gen_random_uuid();
  league uuid;
  fixture uuid;
  future_fixture uuid;
begin
  insert into auth.users values (captain), (guest);
  insert into fixture_private.leagues(name, owner_id)
    values ('Results league', captain) returning id into league;
  insert into fixture_private.fixtures(league_id, home_team, away_team, kickoff)
    values (league, 'A', 'B', now() - interval '1 hour') returning id into fixture;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', guest::text, true);
  begin
    perform public.ff_record_result(league, fixture, 2, 0, 0);
    raise exception 'Non-owner recorded result';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', captain::text, true);
  future_fixture := public.ff_schedule_fixture(league, 'C', 'D', now() + interval '1 hour');
  begin
    perform public.ff_record_result(league, future_fixture, 2, 0, 0);
    raise exception 'Premature result accepted';
  exception when invalid_parameter_value then null;
  end;
  if public.ff_record_result(league, fixture, 2, 0, 0) <> 1
     or public.ff_record_result(league, fixture, 0, 0, 1) <> 2 then
    raise exception 'Result revisions are incorrect';
  end if;
  begin
    perform public.ff_record_result(league, fixture, 9, 9, 1);
    raise exception 'Stale correction accepted';
  exception when serialization_failure then null;
  end;
  reset role;
  if not exists (select 1 from fixture_private.results where league_id = league
    and fixture_id = fixture and home_goals = 0 and away_goals = 0 and revision = 2) then
    raise exception 'Corrected score was not preserved';
  end if;
end $$;

\ir ../supabase/migrations/20261207010100_standings.sql

do $$
declare
  captain uuid := gen_random_uuid();
  guest uuid := gen_random_uuid();
  league uuid;
  fixture uuid;
begin
  insert into auth.users values (captain), (guest);
  insert into fixture_private.leagues(name, owner_id)
    values ('Table test', captain) returning id into league;
  insert into fixture_private.members values (league, captain, 'Captain'), (league, guest, 'Guest');
  insert into fixture_private.fixtures(league_id, home_team, away_team, kickoff)
    values (league, 'A', 'B', now() - interval '1 hour') returning id into fixture;
  insert into fixture_private.picks values (league, fixture, captain, 2, 0), (league, fixture, guest, 1, 0);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', captain::text, true);
  if (select count(*) from public.ff_standings(league) where points = 0 and place = 1) <> 2 then
    raise exception 'Unscored standings are incorrect';
  end if;
  perform public.ff_record_result(league, fixture, 2, 0, 0);
  if not exists (select 1 from public.ff_standings(league)
    where player_id = captain and points = 3 and exact_picks = 1 and place = 1)
    or not exists (select 1 from public.ff_standings(league)
    where player_id = guest and points = 1 and exact_picks = 0 and place = 2) then
    raise exception 'Initial standings are incorrect';
  end if;
  perform public.ff_record_result(league, fixture, 1, 0, 1);
  if not exists (select 1 from public.ff_standings(league)
    where player_id = guest and points = 3 and exact_picks = 1 and place = 1)
    or not exists (select 1 from public.ff_standings(league)
    where player_id = captain and points = 1 and exact_picks = 0 and place = 2) then
    raise exception 'Corrected standings are incorrect';
  end if;
  reset role;
end $$;

\ir ../supabase/migrations/20261207070000_list_leagues.sql

do $$
declare
  captain uuid := gen_random_uuid();
  guest uuid := gen_random_uuid();
  league uuid;
  token uuid;
begin
  insert into auth.users values (captain), (guest);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', captain::text, true);
  league := public.ff_create_league('Listed League', 'Captain');
  token := public.ff_issue_invite(league);
  if not exists (select 1 from public.ff_list_leagues()
    where league_id = league and is_owner and display_name = 'Captain') then
    raise exception 'Owner membership missing';
  end if;
  perform set_config('request.jwt.claim.sub', guest::text, true);
  if exists (select 1 from public.ff_list_leagues()) then
    raise exception 'Outsider saw private leagues';
  end if;
  perform public.ff_join_league(token, 'Guest');
  if not exists (select 1 from public.ff_list_leagues()
    where league_id = league and not is_owner and display_name = 'Guest') then
    raise exception 'Guest membership missing';
  end if;
  reset role;
end $$;

\ir ../supabase/migrations/20261207070100_fixture_results.sql

do $$
declare
  captain uuid := gen_random_uuid();
  league uuid;
  fixture uuid;
begin
  insert into auth.users values (captain);
  insert into fixture_private.leagues(name, owner_id)
    values ('Score view', captain) returning id into league;
  insert into fixture_private.members values (league, captain, 'Captain');
  insert into fixture_private.fixtures(league_id, home_team, away_team, kickoff)
    values (league, 'A', 'B', now() - interval '1 hour') returning id into fixture;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', captain::text, true);
  if not exists (select 1 from public.ff_read_fixtures(league)
    where fixture_id = fixture and locked and result_home is null
      and result_away is null and result_revision = 0) then
    raise exception 'Unrecorded result projection incorrect';
  end if;
  perform public.ff_record_result(league, fixture, 2, 1, 0);
  perform public.ff_record_result(league, fixture, 0, 0, 1);
  if not exists (select 1 from public.ff_read_fixtures(league)
    where fixture_id = fixture and result_home = 0 and result_away = 0
      and result_revision = 2) then
    raise exception 'Corrected result projection incorrect';
  end if;
  reset role;
end $$;
