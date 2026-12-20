-- Keep the original RPC signature and filter before the top-20 cutoff.
create or replace function public.get_genetic_leaderboard()
returns table (nickname text, avatar text, last_boss integer, highest_stage integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  return query select p.nickname, p.avatar,
      coalesce(max(vm.stage + 1) filter (where vm.boss),0)::int,
      max(vm.stage + 1)::int
    from public.profiles p join public.verified_matches vm on vm.user_id=p.user_id
    where p.telegram_id ~ '^[1-9][0-9]*$'
      and vm.created_at >= (select (settings->>'rankingSince')::timestamptz from public.bloom_rules where id)
      and not public.has_role(p.user_id,'admin')
      and lower(trim(p.nickname)) <> 'henrynftnews'
    group by p.user_id,p.nickname,p.avatar
    order by coalesce(max(vm.stage + 1) filter (where vm.boss),0) desc,
      max(vm.stage + 1) desc,p.user_id limit 20;
end;
$$;
revoke execute on function public.get_genetic_leaderboard() from public, anon;
grant execute on function public.get_genetic_leaderboard() to authenticated, service_role;
