begin;

create function public.ff_list_leagues()
returns table (league_id uuid, league_name text, display_name text, is_owner boolean)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.name, m.display_name, l.owner_id = m.user_id
  from fixture_private.members m
  join fixture_private.leagues l on l.id = m.league_id
  where m.user_id = (select auth.uid())
  order by l.created_at desc, l.id
$$;

revoke all on function public.ff_list_leagues() from public, anon, authenticated, service_role;
grant execute on function public.ff_list_leagues() to authenticated;

commit;
