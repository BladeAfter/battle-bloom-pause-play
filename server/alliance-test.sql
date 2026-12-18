-- TESTNET only. Requires alliance.sql and wallet-test.sql.
begin;
create table if not exists public.av_consumption(
 id uuid primary key default gen_random_uuid(),purchase uuid not null references public.money_events(id),deposit uuid not null references public.money_orders(id),
 owner uuid not null references public.profiles(user_id),av bigint not null check(av>0), nano bigint not null check(nano>0),
 created_at timestamptz not null default now(),unique(purchase,deposit));
create index if not exists av_origin on public.av_consumption(deposit);
alter table public.av_consumption enable row level security;
revoke all on public.av_consumption from public,anon,authenticated,service_role;
do $$begin
 if not exists(select from pg_constraint where conname='commission_source_fk' and conrelid='public.referral_commissions'::regclass) then
 alter table public.referral_commissions add constraint commission_source_fk foreign key(source_id) references public.av_consumption(id);
 end if;
end $$;
-- Called by reconciler after checking a confirmed native or Jetton receipt. Never a browser endpoint.
create or replace function public.alliance_consume(purchase_id uuid,deposit_id uuid) returns uuid
language plpgsql security definer set search_path=public,pg_temp set timezone='UTC' as $$
declare p finance_policy;b referral_budget;o money_orders;e money_events;origin av_consumption;remaining bigint;n bigint;benef uuid;value_ep bigint;
begin
 select * into strict p from finance_policy for update;
 select * into strict b from referral_budget for update;
 select * into origin from av_consumption where purchase=purchase_id and deposit=deposit_id;
 if found then return origin.id;end if;
 select * into strict o from money_orders where id=deposit_id and kind='deposit' and status='confirmed' and hash is not null
  and gram_unit>0 and master is not distinct from p.master and treasury=p.treasury and ((master is null and p.decimals=9 and jetton_units is null) or (master is not null and jetton_units=units));
 select * into strict e from money_events where id=purchase_id and kind='purchase' and av<0 and owner=o.owner
  and exists(select from money_events c where c.owner=o.owner and c.ref=o.id and c.hash=o.hash and c.kind='conversion' and c.av=o.amount and c.created_at<=money_events.created_at)
  and exists(select from genesis_draw d where d.owner=o.owner and d.request_id::text=money_events.details->>'request' and d.price=-money_events.av);
 remaining:=least(-e.av-coalesce((select sum(av) from av_consumption where purchase=e.id),0),
 o.amount-coalesce((select sum(av) from av_consumption where deposit=o.id),0));
 if remaining<=0 then raise exception 'Already consumed';end if;
 n:=floor(remaining::numeric*o.units*1000000000/o.amount/power(10::numeric,p.decimals));
 insert into av_consumption(purchase,deposit,owner,av,nano) values(e.id,o.id,o.owner,remaining,n) returning * into origin;
 if not b.enabled or p.gram_unit=0 or not exists(select from referral_profiles where owner=o.owner and not blocked) then return origin.id;end if;
 benef:=o.owner;
 for i in 1..3 loop
  select parent into benef from referral_profiles where owner=benef;
  exit when benef is null;
  value_ep:=floor(n::numeric*b.rates[i]/10000/p.gram_unit);
  if value_ep<1 or exists(select from referral_profiles where owner=benef and blocked) then continue;end if;
  insert into referral_commissions(beneficiary,referred,source_id,level,bps,eligible,amount,unit,after_at)
  values(benef,o.owner,origin.id,i,b.rates[i],n,value_ep,p.gram_unit,now()+make_interval(hours=>b.delay_hours));
 end loop;
 return origin.id;
end $$;

create or replace function public.alliance_admin(u uuid,op text,v jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp set timezone='UTC' as $$
declare p finance_policy;b referral_budget;c referral_commissions;cost bigint;
begin
 if not coalesce(has_role(u,'admin'),false) then raise exception 'Forbidden';end if;
 select * into strict p from finance_policy for update;
 select * into strict b from referral_budget for update;
 if op='configure' then
  update referral_budget set enabled=(v->>'enabled')::boolean,rates=array(select jsonb_array_elements_text(v->'rates')::int),
  maximum=(v->>'maximum')::bigint,daily_limit=(v->>'daily_limit')::int,minimum_wins=(v->>'minimum_wins')::int,
  delay_hours=(v->>'delay_hours')::int,updated_at=now() where id returning * into b;
  if b.maximum<b.distributed+b.reserved or (b.enabled and p.gram_unit=0) then raise exception 'Budget';end if;
 elsif op in ('block','unblock') then
  update referral_profiles set blocked=(op='block') where code=v->>'code';
  if not found then raise exception 'Unknown code';end if;
 elsif op in ('review','approve','credit','reject') then
  select * into strict c from referral_commissions where id=(v->>'id')::uuid for update;
  cost:=c.amount*c.unit;
  if c.status in ('credited','rejected') or c.status=op or (op='approve' and c.status='approved') then return alliance_admin(u,'admin','{}');end if;
  if op='reject' then
   if c.status='approved' then update referral_budget set available=available+cost,reserved=reserved-cost,updated_at=now();end if;
   update referral_commissions set status='rejected' where id=c.id;
  else
   if not b.enabled or c.unit<>p.gram_unit or u in (c.beneficiary,c.referred)
    or exists(select from referral_profiles where owner in (c.beneficiary,c.referred) and blocked)
    or exists(select from money_orders d join av_consumption a on a.deposit=d.id join money_orders w on w.owner=c.beneficiary and w.address=d.address and w.status='confirmed' where a.id=c.source_id)
    then raise exception 'Ineligible';end if;
   if op='review' and c.status='pending' then update referral_commissions set status='review' where id=c.id;
   elsif op='approve' and c.status='review' and c.after_at<=now() and v->>'cleared'='true'
    and (select count(*) from verified_matches where user_id=c.referred)>=b.minimum_wins
    and cost<=least(b.available,b.maximum-b.distributed-b.reserved)
    and c.amount+coalesce((select sum(amount) from referral_commissions where beneficiary=c.beneficiary and approved_at::date=current_date and status in ('approved','credited')),0)<=b.daily_limit then
    update referral_budget set available=available-cost,reserved=reserved+cost,updated_at=now();
    update referral_commissions set status='approved',approved_at=now() where id=c.id returning * into c;
   elsif op<>'credit' or c.status<>'approved' then raise exception 'Review conditions';end if;
   -- A new approval pays immediately in this transaction. Existing reserved
   -- approvals can still use the legacy credit action exactly once.
   if c.status='approved' then
    update referral_budget set reserved=reserved-cost,distributed=distributed+cost,updated_at=now();
    update finance_policy set reserve_gram=reserve_gram+cost;
    insert into ep_accounts(owner,available) values(c.beneficiary,c.amount) on conflict(owner) do update set available=ep_accounts.available+excluded.available;
    insert into money_events(owner,ref,kind,ep,details) values(c.beneficiary,c.id,'commission',c.amount,jsonb_build_object('level',c.level));
    update referral_commissions set status='credited',credited_at=now() where id=c.id;
   end if;
  end if;
 elsif op<>'admin' then raise exception 'Unknown operation'; end if;
 if op<>'admin' then insert into alliance_audit(actor,action,detail) values(u,op,v);end if;
 return (select to_jsonb(r)||jsonb_build_object('queue',coalesce((select jsonb_agg(item) from
  (select jsonb_build_object('id',id,'level',level,'amount',amount,'after',after_at,'status',status,'code',(select code from referral_profiles where owner=beneficiary),'from',(select code from referral_profiles where owner=referred)) item from referral_commissions where status in ('pending','review','approved') order by created_at limit 50 offset coalesce((v->>'offset')::int,0)) q),'[]')) from referral_budget r);
end $$;
revoke all on function public.alliance_consume(uuid,uuid),public.alliance_admin(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.alliance_consume(uuid,uuid),public.alliance_admin(uuid,text,jsonb) to service_role;
create or replace function public.testnet_processing() returns jsonb language sql security definer set search_path=public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('owner',owner,'id',id,'kind',kind,'status',status,'created_at',created_at,'master',master,
 'treasury',treasury,'address',address,'units',units::text,'jettonUnits',jetton_units::text)),'[]')
 from money_orders where (status='processing' or (status='pending' and kind='deposit' and master is null)) and gram_unit>0
$$;
-- Assign consumed AV in chronological order, never more than either side of a receipt.
create or replace function public.reconcile_purchases() returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare sale money_events;deposit_id uuid;
begin
 perform 1 from finance_policy where gram_unit>0 for update;
 if not found then return;end if;
 for sale in select * from money_events e where kind='purchase' and av<0
  and -av>coalesce((select sum(av) from av_consumption where purchase=e.id),0)
  and exists(select from money_orders o where o.owner=e.owner and o.gram_unit>0 and o.kind='deposit' and o.status='confirmed' and o.created_at<=e.created_at)
  order by e.created_at,e.id loop
  for deposit_id in select o.id from money_orders o join money_events c on o.id=c.ref and c.kind='conversion'
   where o.owner=sale.owner and o.kind='deposit' and o.status='confirmed' and o.gram_unit>0 and c.created_at<=sale.created_at
   and o.amount>coalesce((select sum(av) from av_consumption where deposit=o.id),0) order by c.created_at,o.id loop
    exit when -sale.av<=coalesce((select sum(av) from av_consumption where purchase=sale.id),0);
    perform alliance_consume(sale.id,deposit_id);
  end loop;
 end loop;
end $$;
revoke all on function public.reconcile_purchases(),public.testnet_processing() from public,anon,authenticated;
grant execute on function public.reconcile_purchases(),public.testnet_processing() to service_role;
commit;
