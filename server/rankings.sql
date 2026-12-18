-- Keep the original RPC signature and filter before the top-20 cutoff.
create or replace function public.get_genetic_leaderboard()
returns table (nickname text, avatar text, last_boss integer, highest_stage integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  return query select p.nickname, p.avatar, p.last_boss, p.highest_stage from public.profiles p
    where not public.has_role(p.user_id,'admin')
      and lower(trim(p.nickname)) <> 'henrynftnews'
    order by p.last_boss desc, p.highest_stage desc, p.updated_at asc limit 20;
end;
$$;
revoke execute on function public.get_genetic_leaderboard() from public, anon;
grant execute on function public.get_genetic_leaderboard() to authenticated, service_role;
