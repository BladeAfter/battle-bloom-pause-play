-- After ascensao-elemental.sql. Wallet, receipt and inventory commit together.
begin;
alter table public.plant_collection drop constraint if exists plant_collection_species_check;
alter table public.plant_collection add constraint plant_collection_species_check check (species between 0 and 23);
create table if not exists public.genesis_wallet(
 owner uuid primary key references public.profiles(user_id) on delete cascade,
 amber bigint not null default 0 check(amber between 0 and 9007199254740991),
 pending uuid
);
create table if not exists public.genesis_draw(
 owner uuid references public.genesis_wallet(owner) on delete cascade,
 request_id uuid, price integer not null, drops jsonb not null,
 revealed integer[] not null default '{}', created_at timestamptz not null default now(),
 primary key(owner,request_id)
);
create index if not exists genesis_history on public.genesis_draw(owner,created_at desc);
create table if not exists public.genesis_credit(
 receipt text primary key,owner uuid not null references public.genesis_wallet(owner) on delete cascade,
 nano_ton bigint not null, created_at timestamptz default now()
);
alter table public.genesis_wallet enable row level security;
alter table public.genesis_draw enable row level security;
alter table public.genesis_credit enable row level security;
revoke all on public.genesis_wallet,public.genesis_draw,public.genesis_credit from public,anon,authenticated;

-- Call only from a trusted settlement backend AFTER payment verification.
create or replace function public.credit_amber(p_user uuid,p_receipt text,p_nano bigint)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_nano is null or p_nano<=0 or p_nano%100000<>0 or nullif(trim(p_receipt),'') is null then raise exception 'Crédito inválido'; end if;
 insert into public.genesis_wallet(owner) values(p_user) on conflict do nothing;
 insert into public.genesis_credit values(p_receipt,p_user,p_nano,now()) on conflict do nothing;
 if not found then
   if not exists(select 1 from public.genesis_credit where receipt=p_receipt and owner=p_user and nano_ton=p_nano) then raise exception 'Recibo divergente'; end if;
   return;
 end if;
 update public.genesis_wallet set amber=amber+p_nano/100000 where owner=p_user;
end $$;
revoke all on function public.credit_amber(uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.credit_amber(uuid,text,bigint) to service_role;

-- Uniform sample from the random first 32 bits of a v4 UUID. Reject modulo bias.
create or replace function public.genesis_index(n integer) returns integer
language plpgsql set search_path='' as $$
declare v bigint;
begin
 if n is null or n<1 then raise exception 'Limite inválido'; end if;
 loop
  v:=('x'||left(gen_random_uuid()::text,8))::bit(32)::bigint;
  exit when v<4294967296-(4294967296%n);
 end loop;
 return v%n;
end $$;
revoke all on function public.genesis_index(integer) from public,anon,authenticated;

create or replace function public.genesis(p_action text,p_request uuid,p_count integer,p_slot integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); wallet public.genesis_wallet%rowtype; batch public.genesis_draw%rowtype;
 cost integer; tier integer; kind integer; roll integer; plant uuid; duplicate boolean;
 result jsonb:='[]'; history jsonb;
 weights constant integer[] := array[4950,2800,1200,350,350,250,100];
begin
 if u is null then raise exception 'Conta necessária'; end if;
 perform 1 from public.profiles where user_id=u for update;
 if not found then raise exception 'Perfil indisponível'; end if;
 insert into public.genesis_wallet(owner) values(u) on conflict do nothing;
 select * into wallet from public.genesis_wallet where owner=u for update;
 select * into batch from public.genesis_draw where owner=u and request_id=p_request;
 if p_action='draw' then
   if p_request is null or p_count is null or p_count not in (1,5) then raise exception 'Pacote inválido'; end if;
   cost:=case when p_count=1 then 10000 else 45000 end;
   if batch.request_id is not null then
     if cost<>batch.price then raise exception 'Pedido divergente'; end if;
   else
     if wallet.pending is not null then raise exception 'Conclua a invocação anterior'; end if;
     if wallet.amber<cost then raise exception 'Âmbar Vital insuficiente'; end if;
     update public.genesis_wallet set amber=amber-cost,pending=p_request where owner=u returning * into wallet;
     for i in 1..p_count loop
       roll:=public.genesis_index(10000);
       tier:=0;
       while roll>=weights[tier+1] loop
         roll:=roll-weights[tier+1];
         tier:=tier+1;
       end loop;
       kind:=public.genesis_index(24);
       duplicate:=exists(select 1 from public.plant_collection where user_id=u and species=kind);
       insert into public.plant_collection(user_id,species,rarity,representative) values(u,kind,tier,not duplicate) returning id into plant;
       insert into public.discovery_history(user_id,species,rarity,duplicate,dna_gain,free) values(u,kind,tier,duplicate,0,false);
       result:=result||jsonb_build_object('id',plant,'species',kind,'rank',tier);
     end loop;
     insert into public.genesis_draw(owner,request_id,price,drops) values(u,p_request,cost,result);
     insert into public.economy_ledger(user_id,operation,resource,amount,reference) values(u,'genesis','amber',-cost,p_request::text);
   end if;
 elsif p_action='reveal' then
   if wallet.pending is null or wallet.pending is distinct from p_request or p_slot is null or p_slot<0 or p_slot>=jsonb_array_length(batch.drops) then raise exception 'Semente inválida'; end if;
   if not p_slot=any(batch.revealed) then
    update public.genesis_draw set revealed=array_append(revealed,p_slot) where owner=u and request_id=p_request;
   end if;
 elsif p_action='finish' then
   if batch.request_id is null or cardinality(batch.revealed)<>jsonb_array_length(batch.drops) then raise exception 'Revele todas as sementes'; end if;
   update public.genesis_wallet set pending=null where owner=u and pending=p_request;
   if found then wallet.pending:=null; end if;
 elsif p_action is distinct from 'state' then raise exception 'Operação inválida'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('request',request_id,'price',price,'drops',drops,'revealed',revealed,'at',created_at) order by created_at desc),'[]'::jsonb)
 into history from (select * from public.genesis_draw where owner=u order by created_at desc limit 20) h;
 return jsonb_build_object('weights',weights,'balance',wallet.amber,'pending',wallet.pending,'history',history);
end $$;
revoke all on function public.genesis(text,uuid,integer,integer) from public,anon;
grant execute on function public.genesis(text,uuid,integer,integer) to authenticated;
commit;
