-- All fixtures and balances are rolled back, including when an assertion fails.
do $$
declare u uuid; a uuid=gen_random_uuid(); b uuid=gen_random_uuid(); m uuid;
  initial_ep bigint; expected bigint=0; i integer; v bigint;
begin
  begin
    select user_id into strict u from profiles p where not exists(select from ton_orders o where o.user_id=p.user_id and o.status in ('pending','processing')) order by created_at limit 1;
    delete from deposit_reward_claims where user_id=u;
    delete from deposit_reward_plans where user_id=u;
    insert into ton_accounts(user_id) values(u) on conflict do nothing;
    select ep into initial_ep from ton_accounts where user_id=u;
    -- A manual AV grant is not a deposit and a loss pays nothing.
    update ton_accounts set av=av+200000 where user_id=u;
    insert into garden_results(match,owner,kills,won) values(gen_random_uuid(),u,0,false);
    if exists(select from deposit_reward_plans where user_id=u) or (select ep from ton_accounts where user_id=u)<>initial_ep then raise exception 'manual AV/loss rewarded'; end if;
    -- Pending deposits do not create plans.
    insert into ton_orders(id,user_id,kind,amount,nano,address,treasury) values
      (a,u,'deposit',10000,1000000000,'0:'||repeat('1',64),'0:'||repeat('2',64));
    insert into ton_events(user_id,ref,kind) values(u,a,'pending');
    if exists(select from deposit_reward_plans where user_id=u) then raise exception 'pending deposit rewarded'; end if;
    -- Controlled network receipts exercise the real settle operation, without transfers.
    perform ton_finance(u,'settle',a,jsonb_build_object('hash',repeat('a',64),'nano',1000000000,'address','0:'||repeat('1',64),'treasury','0:'||repeat('2',64),'network','mainnet','comment','MB:'||a::text));
    insert into ton_orders(id,user_id,kind,amount,nano,address,treasury) values(b,u,'deposit',20000,2000000000,'0:'||repeat('1',64),'0:'||repeat('2',64));
    perform ton_finance(u,'settle',b,jsonb_build_object('hash',repeat('b',64),'nano',2000000000,'address','0:'||repeat('1',64),'treasury','0:'||repeat('2',64),'network','mainnet','comment','MB:'||b::text));
    if (select count(*) from deposit_reward_plans where user_id=u)<>2 then raise exception 'confirmed deposits missing'; end if;
    for i in 1..10 loop
      m:=gen_random_uuid();
      insert into garden_results(match,owner,kills,won) values(m,u,1,true);
      v:=floor(30000::numeric*i/800)-floor(30000::numeric*(i-1)/800)+75;
      if (select ep from deposit_reward_claims where match_id=m)<>v then raise exception 'wrong per-victory reward'; end if;
      expected:=expected+v;
      insert into garden_results(match,owner,kills,won) values(m,u,1,true) on conflict do nothing;
      if (select ep from ton_accounts where user_id=u)<>initial_ep+expected then raise exception 'duplicate credited'; end if;
    end loop;
    if expected<>1125 then raise exception 'wrong daily amount'; end if;
    insert into garden_results(match,owner,kills,won) values(gen_random_uuid(),u,1,true);
    if (select ep from ton_accounts where user_id=u)<>initial_ep+1125 or (select count(*) from deposit_reward_claims where user_id=u)<>10 then raise exception 'daily cap failed'; end if;
    -- Last payable step keeps fractions and stops exactly at 3x principal.
    update deposit_reward_claims set reward_day=reward_day-1 where user_id=u;
    update deposit_reward_plans set start_day=(now() at time zone 'UTC')::date-79,steps=799,paid_ep=29962 where order_id=a;
    update deposit_reward_plans set start_day=(now() at time zone 'UTC')::date-80 where order_id=b;
    m:=gen_random_uuid(); insert into garden_results(match,owner,kills,won) values(m,u,1,true);
    if (select ep from deposit_reward_claims where match_id=m)<>38 or (select paid_ep from deposit_reward_plans where order_id=a)<>30000 then raise exception 'final fraction/expired plan failed'; end if;
    insert into garden_results(match,owner,kills,won) values(gen_random_uuid(),u,1,true);
    if (select ep from ton_accounts where user_id=u)<>initial_ep+1163 then raise exception 'reward exceeded 3x'; end if;
    if has_function_privilege('authenticated','public.deposit_victory_receipt(uuid,uuid)','EXECUTE') or has_table_privilege('authenticated','public.deposit_reward_plans','INSERT') then raise exception 'unsafe player access'; end if;
    raise exception using errcode='Z0001',message='all deposit reward checks passed';
  exception when sqlstate 'Z0001' then
    raise notice 'All checks passed; all fixtures and balance changes rolled back';
  end;
end $$;
