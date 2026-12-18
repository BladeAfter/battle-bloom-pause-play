create or replace function public.genesis(p_action text,p_request uuid,p_count integer,p_slot integer) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); a public.ton_accounts; b public.genesis_batches; cost integer; probs jsonb; rank integer; roll numeric; cumulative numeric; v_species integer; plant uuid; result jsonb:='[]'; j integer; history jsonb; pending uuid;
begin
if u is null then raise exception 'Autenticação necessária'; end if;
if p_action is null or p_action not in ('state','draw','reveal','finish') or p_count is null or p_count not in (1,5) or p_slot is null or p_slot not between 0 and 4 or p_request is null then raise exception 'Pedido inválido'; end if;
insert into ton_accounts(user_id) values(u) on conflict do nothing;
select * into strict a from ton_accounts where user_id=u for update;
select value into probs from game_config where key='rarity_probabilities';
if probs is null or jsonb_array_length(probs)<>7 or (select sum(value::numeric) from jsonb_array_elements_text(probs))<>100 or exists(select 1 from jsonb_array_elements_text(probs) where value::numeric<0) then raise exception 'Probabilidades indisponíveis'; end if;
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
   for j in 1..p_count loop
    roll:=('x'||encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::bigint::numeric/4294967296*100; cumulative:=0; rank:=6;
    for k in 0..6 loop cumulative:=cumulative+(probs->>k)::numeric; if roll<cumulative then rank:=k; exit; end if; end loop;
    v_species:=floor(('x'||encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::bigint::numeric/4294967296*22)::integer;
    insert into plant_collection(user_id,species,rarity,representative) values(u,v_species,rank,not exists(select 1 from plant_collection p where p.user_id=u and p.species=v_species and p.representative)) returning id into plant;
    result:=result||jsonb_build_array(jsonb_build_object('id',plant,'species',v_species,'rank',rank));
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