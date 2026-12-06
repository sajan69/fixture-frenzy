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
