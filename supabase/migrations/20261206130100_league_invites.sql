begin;

create table fixture_private.invites (
  token_hash bytea primary key,
  league_id uuid not null references fixture_private.leagues(id) on delete cascade,
  expires_at timestamptz not null
);
alter table fixture_private.invites enable row level security;
revoke all on fixture_private.invites from public, anon, authenticated, service_role;

create function public.ff_issue_invite(p_league uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  token uuid := pg_catalog.gen_random_uuid();
begin
  if caller is null or not exists (
    select 1 from fixture_private.leagues where id = p_league and owner_id = caller
  ) then
    raise exception 'League unavailable' using errcode = '42501';
  end if;
  insert into fixture_private.invites(token_hash, league_id, expires_at)
    values (sha256(uuid_send(token)), p_league, clock_timestamp() + interval '24 hours');
  return token;
end;
$$;

create function public.ff_join_league(p_token uuid, p_display_name text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  invite fixture_private.invites%rowtype;
begin
  if caller is null then
    raise exception 'Sign in to join a league' using errcode = '42501';
  end if;
  delete from fixture_private.invites
    where token_hash = sha256(uuid_send(p_token))
    returning * into invite;
  if not found or invite.expires_at <= clock_timestamp() then
    raise exception 'Invite unavailable' using errcode = '22023';
  end if;
  insert into fixture_private.members(league_id, user_id, display_name)
    values (invite.league_id, caller, btrim(p_display_name));
  return invite.league_id;
end;
$$;

revoke all on function public.ff_issue_invite(uuid), public.ff_join_league(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.ff_issue_invite(uuid), public.ff_join_league(uuid, text)
  to authenticated;

commit;
