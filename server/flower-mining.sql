-- Lovable Cloud rollout. Apply once, after genesis_batches and ton_accounts.
begin;
create table public.flower_mines (
 owner uuid not null references public.profiles(user_id) on delete cascade,
 species int not null, rank int not null check(rank between -1 and 6),
 fragments int not null default 0 check(fragments>=0),
 settled bigint not null, remainder bigint not null default 0 check(remainder between 0 and 86399),
 paid bigint not null default 0, primary key(owner,species)
);
create table public.flower_fragments (
 source_id uuid primary key, owner uuid not null references public.profiles(user_id) on delete cascade,
 species int not null, original jsonb not null, kept jsonb not null, created_at timestamptz default now()
);
alter table public.flower_mines enable row level security;
alter table public.flower_fragments enable row level security;
revoke all on public.flower_mines,public.flower_fragments from public,anon,authenticated;

-- Only paid receipts enable production. Preserve fractional EP across syncs.
create function public.flower_sync(u uuid) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 m flower_mines; keeper plant_collection; other plant_collection; best plant_collection;
 rates constant int[]:=array[0,80,100,125,200,250,400,400];
 stamp bigint; units bigint; credit bigint:=0; daily int:=0;
 added int; levels int; result jsonb:='{}';
begin
 perform 1 from ton_accounts where user_id=u for update;
 if not found then return jsonb_build_object('daily',0,'flowers',result); end if;
 stamp:=floor(extract(epoch from clock_timestamp()))::bigint;
 -- A fragment-only record (-1) never earns EP without a paid receipt.
 insert into flower_mines(owner,species,rank,settled)
 select u,species,-1,stamp from plant_collection where user_id=u group by species having count(*)>1
 on conflict do nothing;
 for m in select * from flower_mines where owner=u order by species for update loop
  units:=m.remainder+greatest(0,stamp-m.settled)*rates[m.rank+2];
  credit:=credit+units/86400;
  daily:=daily+rates[m.rank+2];
  added:=0;
  perform 1 from plant_collection where user_id=u and species=m.species order by id for update;
  select * into keeper from plant_collection where user_id=u and species=m.species and representative;
  if found and not keeper.locked and not exists(
    select from bloom_runs where player=u and not collected and keeper.id=any(squad)
  ) and not exists(select from bloom_explorers where player=u and duel->>'state'='active') then
   best:=keeper;
   for other in select * from plant_collection p where p.user_id=u and p.species=m.species
    and not p.representative and not p.locked and p.origin is distinct from 'Starter'
    and not exists(select from bloom_runs where player=u and not collected and p.id=any(squad))
    and not exists(select from bloom_explorers where player=u and garden::text like '%'||p.id::text||'%')
    order by p.id loop
    -- Preserve the stable team ID, archive both snapshots before folding copies.
    insert into flower_fragments(source_id,owner,species,original,kept)
     values(other.id,u,m.species,to_jsonb(other),to_jsonb(keeper));
    if (other.rarity*12+other.genetic_stage*10+other.bioimplant*4,other.rarity)>
       (best.rarity*12+best.genetic_stage*10+best.bioimplant*4,best.rarity) then best:=other; end if;
    delete from plant_collection where id=other.id and user_id=u;
    added:=added+1;
   end loop;
   m.fragments:=m.fragments+added;
   levels:=least(4-best.genetic_stage,m.fragments/3);
   if added>0 or levels>0 then
    update plant_collection set rarity=best.rarity,genetic_stage=best.genetic_stage+levels,
      bioimplant=best.bioimplant,hybrid_form=best.hybrid_form where id=keeper.id and user_id=u;
    m.fragments:=m.fragments-3*levels;
   end if;
  end if;
  update flower_mines set settled=greatest(stamp,settled),remainder=units%86400,
   paid=paid+units/86400,fragments=m.fragments where owner=u and species=m.species;
  result:=result||jsonb_build_object(m.species::text,jsonb_build_object('daily',rates[m.rank+2],'fragments',m.fragments));
 end loop;
 if credit>0 then update ton_accounts set ep=ep+credit where user_id=u; end if;
 return jsonb_build_object('daily',daily,'flowers',result);
end $$;
revoke all on function public.flower_sync(uuid) from public,anon,authenticated;
grant execute on function public.flower_sync(uuid) to service_role;

-- Record the highest paid rank per species. Settle the old rate before upgrades.
create function public.flower_batch() returns trigger language plpgsql security definer
 set search_path=public,pg_temp as $$
begin
 if new.price<=0 then return new; end if;
 perform flower_sync(new.user_id);
 insert into flower_mines(owner,species,rank,settled)
 select new.user_id,(d->>'species')::int,max((d->>'rank')::int),floor(extract(epoch from clock_timestamp()))::bigint
 from jsonb_array_elements(new.drops) d group by 2
 on conflict(owner,species) do update set rank=greatest(flower_mines.rank,excluded.rank);
 perform flower_sync(new.user_id);
 return new;
end $$;
revoke all on function public.flower_batch() from public,anon,authenticated;
lock table public.genesis_batches in share row exclusive mode;
insert into public.flower_mines(owner,species,rank,settled)
select b.user_id,(d->>'species')::int,max((d->>'rank')::int),floor(extract(epoch from now()))::bigint
from public.genesis_batches b cross join lateral jsonb_array_elements(b.drops) d
where b.price>0 group by 1,2;
create trigger flower_paid after insert on public.genesis_batches for each row execute function public.flower_batch();
commit;
