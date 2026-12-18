begin;
create table if not exists public.garden_ids(
 owner uuid primary key references public.profiles(user_id) on delete cascade,
 tag uuid unique not null default gen_random_uuid(), portrait text not null default '');
create table if not exists public.garden_results(
 owner uuid not null references public.profiles(user_id) on delete cascade,
 match uuid not null, kills integer not null check(kills>=0), won boolean not null, primary key(owner,match));
alter table public.garden_ids enable row level security;
alter table public.garden_results enable row level security;
revoke all on public.garden_ids,public.garden_results from public,anon,authenticated;
grant insert,select on public.garden_results to service_role;
create or replace function public.garden_identity(n text default null,a text default null) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); r jsonb;
begin
 insert into garden_ids(owner) values(u) on conflict do nothing;
 if n is not null then
 if a is null or (a not in ('','telegram') and not exists(select from plant_collection where user_id=u and 'p:'||id::text=a) and not exists(select from mutant_creations where owner=u and 'm:'||id::text=a)) then raise exception 'Avatar bloqueado';end if;
 update profiles set nickname=trim(n) where user_id=u;
 update garden_ids set portrait=a where owner=u;
 end if;
 select jsonb_build_object('tag','MG-'||upper(replace(g.tag::text,'-','')),'avatar',g.portrait,'joined',p.created_at,
 'wins',(select count(*) from verified_matches where user_id=u),
 'losses',(select count(*) from garden_results where owner=u and not won),
 'kills',(select coalesce(sum(kills),0) from garden_results where owner=u),
 'summons',(select count(*) from discovery_history where user_id=u),
 'milestones',(p.highest_stage>=1)::int+(p.last_boss>=10)::int+((select count(distinct species) from plant_collection where user_id=u)>=10)::int+exists(select from plant_collection where user_id=u and genetic_stage>=4)::int)
 into r from garden_ids g join profiles p on p.user_id=g.owner where g.owner=u;
 return r;
end $$;
revoke all on function public.garden_identity(text,text) from public,anon;
grant execute on function public.garden_identity(text,text) to authenticated;
commit;
