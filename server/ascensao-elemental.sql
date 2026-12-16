-- Apply once in Lovable Cloud after 0004, before deploying the client.
begin;
alter table public.plant_collection
  drop constraint if exists plant_collection_user_id_species_key,
  add column if not exists locked boolean not null default false,
  add column if not exists representative boolean not null default true;
create unique index if not exists elemental_representative
  on public.plant_collection(user_id,species) where representative;
update public.game_config set value='[50,25,14,7,3,0.9,0.1]'::jsonb where key='rarity_probabilities';

-- One row per draw, including repeats. Receipts make retries idempotent.
create table if not exists public.elemental_receipts (
 user_id uuid references public.profiles(user_id) on delete cascade,
 request_id uuid not null, payload jsonb not null, result jsonb not null,
 primary key(user_id,request_id)
);
alter table public.elemental_receipts enable row level security;
revoke all on public.elemental_receipts from public,anon,authenticated;
revoke execute on function public.incubate_genetic(integer,boolean) from public,anon,authenticated,service_role;

create or replace function public.elemental_action(p_request uuid,p_action text,p_ids uuid[],p_amount integer,p_free boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 player public.profiles%rowtype;
 target public.plant_collection%rowtype;
 receipt public.elemental_receipts%rowtype;
 payload_json jsonb:=jsonb_build_array(p_action,p_ids,p_amount,p_free);
 odds jsonb;
 roll integer;
 threshold integer;
 tier integer;
 kind integer;
 existing boolean;
 result_json jsonb;
 drops jsonb:='[]';
 new_id uuid;
 highest integer;
 replaces boolean;
 reward integer:=0;
 gain integer;
begin
 select * into player from public.profiles where user_id=u for update;
 if not found or p_request is null then raise exception 'Conta ou operação inválida'; end if;
 select * into receipt from public.elemental_receipts where user_id=u and request_id=p_request;
 if found then
  if receipt.payload<>payload_json then raise exception 'Operação divergente'; end if;
  return receipt.result;
 end if;
 if p_action='summon' then
  if p_amount is null or p_amount not in (1,10) or p_free is null or (p_free and p_amount<>1)
    then raise exception 'Quantidade inválida'; end if;
  if p_free and player.last_free_incubation=current_date then raise exception 'Invocação gratuita já usada'; end if;
  if not p_free and player.genetic_seeds<p_amount then raise exception 'Sementes insuficientes'; end if;
  select value into odds from public.game_config where key='rarity_probabilities';
  if odds is distinct from '[50,25,14,7,3,0.9,0.1]'::jsonb then raise exception 'Probabilidades inválidas'; end if;
  for draw in 1..p_amount loop
   roll:=floor(random()*1000); threshold:=0;
   for j in 0..6 loop
    threshold:=threshold+((odds->>j)::numeric*10)::int;
    if roll<threshold then tier:=j; exit; end if;
   end loop;
   kind:=floor(random()*22);
   existing:=exists(select 1 from public.plant_collection where user_id=u and species=kind);
   gain:=case when existing then (tier+1)*5 else 0 end;
   reward:=reward+gain;
   insert into public.plant_collection(user_id,species,rarity,representative)
    values(u,kind,tier,not existing) returning id into new_id;
   insert into public.discovery_history(user_id,species,rarity,duplicate,dna_gain,free)
    values(u,kind,tier,existing,gain,p_free);
   drops:=drops||jsonb_build_object('id',new_id,'species',kind,'rarity',tier,'duplicate',existing,'dnaGain',gain);
  end loop;
  update public.profiles set genetic_seeds=genetic_seeds-case when p_free then 0 else p_amount end,
   last_free_incubation=case when p_free then current_date else last_free_incubation end,
   dna_samples=dna_samples+reward,updated_at=now() where user_id=u;
  if not p_free then insert into public.economy_ledger(user_id,operation,resource,amount,reference)
    values(u,'summon','genetic_seeds',-p_amount,p_request::text); end if;
  if reward>0 then insert into public.economy_ledger(user_id,operation,resource,amount,reference)
    values(u,'duplicate','dna_samples',reward,p_request::text); end if;
  result_json:=jsonb_build_object('results',drops,'dnaGain',reward,'reference',p_request);
 else
  select * into target from public.plant_collection where user_id=u and id=p_ids[1] for update;
  if not found then raise exception 'Planta indisponível'; end if;
  if p_action='fuse' then
   if cardinality(p_ids)<>3 or target.rarity>=6 then raise exception 'Ascensão inválida'; end if;
   perform 1 from public.plant_collection where user_id=u and id=any(p_ids) order by id for update;
   select max(genetic_stage),bool_or(representative) into highest,replaces
    from public.plant_collection where user_id=u and id=any(p_ids) and species=target.species
    and rarity=target.rarity and not locked and bioimplant=0
    and not (representative and species=any(player.selected_deck))
    having count(*)=3;
   if not found then raise exception 'Escolha três exemplares distintos, iguais em espécie e classe, livres de bloqueio e equipamento'; end if;
   delete from public.plant_collection where user_id=u and id=any(p_ids);
   insert into public.plant_collection(user_id,species,rarity,genetic_stage,representative)
    values(u,target.species,target.rarity+1,highest,replaces) returning id into new_id;
   insert into public.economy_ledger(user_id,operation,resource,amount,reference)
    values(u,'ascension','plant',-2,p_request::text);
  elsif p_action='select' then
   update public.plant_collection set representative=false where user_id=u and species=target.species and representative;
   update public.plant_collection set representative=true where user_id=u and id=target.id;
  elsif p_action in ('lock','unlock') then
   update public.plant_collection set locked=(p_action='lock') where user_id=u and id=target.id;
  else raise exception 'Operação inválida';
  end if;
  result_json:=jsonb_build_object('id',coalesce(new_id,target.id));
 end if;
 insert into public.elemental_receipts values(u,p_request,payload_json,result_json);
 return result_json;
end;
$$;
revoke all on function public.elemental_action(uuid,text,uuid[],integer,boolean) from public,anon;
grant execute on function public.elemental_action(uuid,text,uuid[],integer,boolean) to authenticated;

create or replace function public.update_game_deck(p_deck integer[])
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.profiles where user_id=auth.uid() for update;
 if not found or cardinality(p_deck) is distinct from 6 or
    (select count(*) from public.plant_collection where user_id=auth.uid() and representative and species=any(p_deck))<>6
    then raise exception 'Selecione seis espécies disponíveis'; end if;
 update public.profiles set selected_deck=p_deck,updated_at=now() where user_id=auth.uid();
 return jsonb_build_object('deck',p_deck);
end;
$$;
commit;
