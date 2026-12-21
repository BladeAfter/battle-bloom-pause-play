create table if not exists public.bloom_tower_progress (
 player uuid not null references public.profiles(user_id) on delete cascade,
 floor int not null check(floor>0),
 day date not null default (now() at time zone 'UTC')::date,
 dna int not null check(dna in (0,3)),
 primary key(player,floor)
);
grant all on public.bloom_tower_progress to service_role;
revoke all on public.bloom_tower_progress from public,anon,authenticated;
alter table public.bloom_tower_progress enable row level security;
create index if not exists bloom_tower_progress_day on public.bloom_tower_progress(player,day);
create or replace function public.bloom_tower_today(u uuid) returns int
language sql stable security definer set search_path=public,pg_temp as $$
 select greatest(
 (select count(*)::int from bloom_tower_progress where player=u and day=(now() at time zone 'UTC')::date),
 (select count(*)::int from bloom_log where player=u and action='tower' and value>0 and gain>0
 and moment>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')
 )
$$;
revoke all on function public.bloom_tower_today(uuid) from public,anon,authenticated;
grant execute on function public.bloom_tower_today(uuid) to service_role;
create or replace function public.bloom_guard_tower_progress() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare prize int;
begin
 if new.peak<=old.peak then return new; end if;
 if new.peak<>old.peak+1 then raise exception 'Floor';end if;
 if bloom_tower_today(new.player)>=5 then raise exception 'Tower daily limit: 5';end if;
 prize:=case when new.peak%5=0 then 3 else 0 end;
 insert into bloom_tower_progress(player,floor,dna) values(new.player,new.peak,prize);
 if prize>0 then
  update profiles set dna_samples=dna_samples+prize,updated_at=now() where user_id=new.player;
  insert into economy_ledger(user_id,operation,resource,amount,reference)
  values(new.player,'tower_milestone','dna_samples',prize,new.peak::text);
 end if;
 return new;
end $$;
revoke all on function public.bloom_guard_tower_progress() from public,anon,authenticated;
create or replace trigger bloom_guard_tower_progress before update of peak on public.bloom_explorers
 for each row execute function public.bloom_guard_tower_progress();
-- Patch the deployed function without replacing unrelated production changes.
do $$
declare original text; patched text;
begin
 original:=pg_get_functiondef('public.bloom_explore(uuid,text,uuid,jsonb)'::regprocedure);
 patched:=replace(original,$a$elsif op='tower' then$a$,$b$elsif op='tower' then
  if target>me.peak and bloom_tower_today(u)>=5 then raise exception 'Tower daily limit: 5';end if;$b$);
 patched:=replace(patched,$a$'peak',me.peak,$a$,$b$'peak',me.peak,'towerToday',bloom_tower_today(u),$b$);
 if patched=original or position('towerToday' in patched)=0 then raise exception 'Tower patch mismatch';end if;
 execute patched;
end $$;
