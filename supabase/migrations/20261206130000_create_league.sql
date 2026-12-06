begin;

create function public.ff_create_league(p_name text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  new_league uuid;
begin
  if caller is null then
    raise exception 'Sign in to create a league' using errcode = '42501';
  end if;
  insert into fixture_private.leagues(name, owner_id)
    values (btrim(p_name), caller) returning id into new_league;
  insert into fixture_private.members(league_id, user_id, display_name)
    values (new_league, caller, btrim(p_display_name));
  return new_league;
end;
$$;

revoke all on function public.ff_create_league(text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.ff_create_league(text, text) to authenticated;

commit;
