-- The Data API cannot access these tables. Application access goes through
-- explicitly granted functions that verify the caller's league membership.
create schema fixture_private;
revoke all on schema fixture_private from public, anon, authenticated;

create table fixture_private.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  owner_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table fixture_private.members (
  league_id uuid not null references fixture_private.leagues(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  primary key (league_id, user_id)
);

create table fixture_private.fixtures (
  league_id uuid not null references fixture_private.leagues(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  home_team text not null check (char_length(btrim(home_team)) between 1 and 60),
  away_team text not null check (char_length(btrim(away_team)) between 1 and 60),
  kickoff timestamptz not null check (isfinite(kickoff)),
  primary key (league_id, id),
  check (lower(btrim(home_team)) <> lower(btrim(away_team)))
);

create table fixture_private.picks (
  league_id uuid not null,
  fixture_id uuid not null,
  user_id uuid not null,
  home_goals smallint not null check (home_goals between 0 and 99),
  away_goals smallint not null check (away_goals between 0 and 99),
  primary key (league_id, fixture_id, user_id),
  foreign key (league_id, fixture_id)
    references fixture_private.fixtures(league_id, id) on delete cascade,
  foreign key (league_id, user_id)
    references fixture_private.members(league_id, user_id) on delete cascade
);

alter table fixture_private.leagues enable row level security;
alter table fixture_private.members enable row level security;
alter table fixture_private.fixtures enable row level security;
alter table fixture_private.picks enable row level security;
revoke all on all tables in schema fixture_private from public, anon, authenticated;
