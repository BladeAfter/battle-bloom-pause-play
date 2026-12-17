-- After hybrid-lab.sql. Only the trusted game server can submit a validated genome.
begin;
create table if not exists public.mutant_creations(
 owner uuid not null references public.profiles(user_id) on delete cascade,
 id uuid primary key, genome jsonb not null, rank int not null check(rank between 0 and 6),
 cost int not null check(cost>=32), xp int not null default 0,
 slot int not null default -1 check(slot between -1 and 5), created_at timestamptz default now());
create unique index if not exists one_active_mutant on public.mutant_creations(owner) where slot>=0;
create index if not exists mutant_archive on public.mutant_creations(owner,created_at desc);
alter table public.mutant_creations enable row level security;
revoke all on public.mutant_creations from public,anon,authenticated;
create or replace function public.mutant_collection(u uuid, action text, ref uuid, spec jsonb, price int, rarity int, position_id int)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare balance int; result jsonb;
begin
 select dna_samples into strict balance from profiles where user_id=u for update;
 if action='create' and not exists(select from mutant_creations where id=ref and owner=u) then
  if price>balance then raise exception 'DNA insuficiente';end if;
  insert into mutant_creations(owner,id,genome,cost,rank) values(u,ref,spec,price,rarity);
  update profiles set dna_samples=dna_samples-price where user_id=u returning dna_samples into balance;
  insert into economy_ledger(user_id,operation,resource,amount,reference) values(u,'mutant','dna_samples',-price,ref::text);
 elsif action='equip' then
  update mutant_creations set slot=-1 where owner=u and slot>=0;
  update mutant_creations set slot=position_id where owner=u and id=ref;
  if not found then raise exception 'Criação desconhecida';end if;
 end if;
 select coalesce(jsonb_agg(genome||jsonb_build_object('owner',owner,'id',id,'slot',slot,'rank',rank,'xp',xp,'at',floor(extract(epoch from created_at)*1000)) order by created_at desc),'[]') into result from mutant_creations where owner=u;
 return jsonb_build_object('items',result,'dna',balance,'unlocks',jsonb_build_array(true,
 exists(select from plant_collection where user_id=u and genetic_stage>0),
 exists(select from hybrid_experiments where user_id=u),
 exists(select from verified_matches where user_id=u and boss),
 exists(select from plant_collection where user_id=u and plant_collection.rarity>=5)));
end $$;
revoke all on function public.mutant_collection(uuid,text,uuid,jsonb,int,int,int) from public,anon,authenticated;
grant execute on function public.mutant_collection(uuid,text,uuid,jsonb,int,int,int) to service_role;
create or replace function public.mutant_training() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin update mutant_creations set xp=xp+1 where owner=new.user_id and slot>=0;return new;end $$;
drop trigger if exists mutant_training on public.verified_matches;
create trigger mutant_training after insert on public.verified_matches for each row execute function public.mutant_training();
commit;
