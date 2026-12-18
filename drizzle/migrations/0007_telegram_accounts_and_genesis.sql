alter table public.profiles add column telegram_id text unique, add column telegram_username text, add column telegram_first_name text, add column telegram_last_name text, add column telegram_photo_url text, add column telegram_language text, add column last_seen_at timestamptz;
update public.profiles p set telegram_id=u.raw_app_meta_data->>'telegram_id',telegram_username=u.raw_app_meta_data->>'telegram_username' from auth.users u where u.id=p.user_id and u.raw_app_meta_data->>'telegram_id' ~ '^[0-9]+$';
create or replace function public.handle_new_game_user() returns trigger language plpgsql security definer set search_path=public as $$ begin
insert into public.profiles(user_id,nickname,selected_deck,telegram_id,telegram_username,last_seen_at) values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'name',''),'Guardião'),24),array[0,5],new.raw_app_meta_data->>'telegram_id',new.raw_app_meta_data->>'telegram_username',now());
insert into public.plant_collection(user_id,species) values(new.id,0),(new.id,5);
insert into public.user_roles(user_id,role) values(new.id,'user');
insert into public.ton_accounts(user_id) values(new.id);
return new; end $$;
create table public.telegram_launches(proof text primary key, browser_key uuid not null, telegram_id text not null, created_at timestamptz not null default now());
grant all on public.telegram_launches to service_role;
alter table public.telegram_launches enable row level security;
create function public.claim_telegram_launch(p_proof text,p_browser uuid,p_telegram text) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$ declare accepted boolean; begin
insert into telegram_launches(proof,browser_key,telegram_id) values(p_proof,p_browser,p_telegram) on conflict do nothing;
select browser_key=p_browser and telegram_id=p_telegram into accepted from telegram_launches where proof=p_proof;
return accepted; end $$;
revoke all on function public.claim_telegram_launch(text,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_telegram_launch(text,uuid,text) to service_role;
create table public.genesis_batches(request uuid primary key,user_id uuid not null references public.profiles(user_id),price integer not null, count integer not null, revealed integer[] not null default '{}', drops jsonb not null, finished boolean not null default false, created_at timestamptz not null default now());
create unique index genesis_one_pending on public.genesis_batches(user_id) where not finished;
create index genesis_owner_created on public.genesis_batches(user_id,created_at desc,request);
grant select on public.genesis_batches to authenticated;
grant all on public.genesis_batches to service_role;
alter table public.genesis_batches enable row level security;
create policy genesis_owner_read on public.genesis_batches for select to authenticated using(user_id=(select auth.uid()));
create function public.genesis(p_action text,p_request uuid,p_count integer,p_slot integer) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); a public.ton_accounts; b public.genesis_batches; cost integer; probs jsonb; rank integer; roll numeric; cumulative numeric; species integer; plant uuid; result jsonb:='[]'; j integer; history jsonb; pending uuid;
begin
if u is null then raise exception 'Autenticação necessária'; end if;
if p_action not in ('state','draw','reveal','finish') or p_count not in (1,5) or p_slot not between 0 and 4 then raise exception 'Pedido inválido'; end if;
insert into ton_accounts(user_id) values(u) on conflict do nothing;
select * into strict a from ton_accounts where user_id=u for update;
select * into b from genesis_batches where request=p_request;
if b.request is not null and b.user_id<>u then raise exception 'Pedido indisponível'; end if;
if p_action='draw' then
 if b.request is not null then
  if b.count<>p_count then raise exception 'Pedido incompatível'; end if;
 else
  select * into b from genesis_batches where user_id=u and not finished;
  if b.request is null then
   cost:=case when p_count=1 then 10000 else 45000 end;
   if a.av<cost then raise exception 'Saldo insuficiente'; end if;
   select value into probs from game_config where key='rarity_probabilities';
   if jsonb_array_length(probs)<>7 or (select sum(value::numeric) from jsonb_array_elements_text(probs))<>100 then raise exception 'Probabilidades indisponíveis'; end if;
   for j in 1..p_count loop
    roll:=('x'||encode(gen_random_bytes(4),'hex'))::bit(32)::bigint::numeric/4294967296*100; cumulative:=0; rank:=6;
    for k in 0..6 loop cumulative:=cumulative+(probs->>k)::numeric; if roll<cumulative then rank:=k; exit; end if; end loop;
    species:=floor(('x'||encode(gen_random_bytes(4),'hex'))::bit(32)::bigint::numeric/4294967296*22)::integer;
    insert into plant_collection(user_id,species,rarity,representative) values(u,species,rank,not exists(select 1 from plant_collection where user_id=u and plant_collection.species=species and representative)) returning id into plant;
    result:=result||jsonb_build_array(jsonb_build_object('id',plant,'species',species,'rank',rank));
   end loop;
   update ton_accounts set av=av-cost where user_id=u;
   insert into genesis_batches(request,user_id,price,count,drops) values(p_request,u,cost,p_count,result);
   insert into economy_ledger(user_id,operation,resource,amount,reference) values(u,'genesis','av',-cost,p_request::text);
  end if;
 end if;
elsif p_action in ('reveal','finish') then
 if b.request is null then raise exception 'Invocação indisponível'; end if;
 if p_action='reveal' then
  if p_slot>=b.count then raise exception 'Semente inválida'; end if;
  if not p_slot=any(b.revealed) then update genesis_batches set revealed=array_append(revealed,p_slot) where request=b.request; end if;
 else
  if cardinality(b.revealed)<>b.count then raise exception 'Revele todas as sementes'; end if;
  update genesis_batches set finished=true where request=b.request;
 end if;
end if;
select request into pending from genesis_batches where user_id=u and not finished;
select coalesce(jsonb_agg(jsonb_build_object('request',request,'price',price,'at',created_at,'revealed',revealed,'drops',drops) order by created_at desc,request),'[]') into history from (select * from genesis_batches where user_id=u order by (not finished) desc,created_at desc,request limit 20) recent;
select * into a from ton_accounts where user_id=u;
return jsonb_build_object('balance',a.av,'pending',pending,'history',history,'probabilities',probs);
end $$;
revoke all on function public.genesis(text,uuid,integer,integer) from public,anon;
grant execute on function public.genesis(text,uuid,integer,integer) to authenticated,service_role;