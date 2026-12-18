-- Isolated test database only. No production chain or signing key.
begin;
revoke execute on function public.credit_amber(uuid,text,bigint) from service_role;
create table if not exists public.finance_policy(
 id boolean primary key default true check(id), reserve_nano bigint not null default 0 check(reserve_nano>=0),
 daily_ep bigint not null default 0 check(daily_ep between 0 and 1000000000),
 fee_bps int not null default 1000 check(fee_bps between 0 and 5000),
 minimum int not null default 10000 check(minimum>=1), ceiling int not null default 1000000 check(ceiling>=minimum),
 gram_av int not null default 10000 check(gram_av between 1 and 1000000),
 deposits boolean not null default false, withdrawals boolean not null default false,
 master text, treasury text, decimals int check(decimals between 0 and 12));
-- Zero selects legacy TON test books. Never relabel TON as a Jetton.
alter table public.finance_policy add column if not exists gram_unit bigint not null default 0 check(gram_unit between 0 and 1000000000);
alter table public.finance_policy add column if not exists reserve_gram bigint not null default 0 check(reserve_gram>=0);
insert into public.finance_policy(id) values(true) on conflict do nothing;
create table if not exists public.ep_accounts(owner uuid primary key references public.profiles(user_id),available bigint not null default 0 check(available between 0 and 9007199254740991),held bigint not null default 0 check(held>=0));
create table if not exists public.money_orders(
 id uuid primary key, owner uuid not null references public.ep_accounts(owner),kind text not null check(kind in ('deposit','withdraw')),
 amount bigint not null check(amount>0), units bigint not null, fee bigint not null default 0,
 address text not null, master text, treasury text, status text not null,
 hash text unique, created_at timestamptz not null default now());
alter table public.money_orders add column if not exists gram_unit bigint not null default 0;
alter table public.money_orders add column if not exists jetton_units numeric(38,0);
create unique index if not exists money_inflight on public.money_orders(owner,kind) where status in ('pending','processing');
create table if not exists public.money_events(
 id uuid primary key default gen_random_uuid(),owner uuid, ref uuid not null, kind text not null,
 av bigint not null default 0, ep bigint not null default 0, nano bigint not null default 0,
 hash text, details jsonb not null default '{}', created_at timestamptz not null default now(),unique(ref,kind));
create unique index if not exists one_reward on public.money_events(owner,(details->>'mission')) where kind='reward';
alter table public.money_orders enable row level security;
alter table public.money_events enable row level security;
alter table public.ep_accounts enable row level security;
alter table public.finance_policy enable row level security;
revoke all on public.money_orders,public.money_events,public.ep_accounts,public.finance_policy from public,anon,authenticated,service_role;
create or replace function public.log_draw() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin insert into money_events(owner,ref,kind,av,details) values(new.owner,gen_random_uuid(),'purchase',-new.price,jsonb_build_object('request',new.request_id));return new;end $$;
drop trigger if exists wallet_purchase on public.genesis_draw;
create trigger wallet_purchase after insert on public.genesis_draw for each row execute function public.log_draw();
insert into public.money_events(owner,ref,kind,av,details) select owner,gen_random_uuid(),'purchase',-price,jsonb_build_object('request',request_id) from public.genesis_draw d where not exists(select from public.money_events e where e.owner=d.owner and e.details->>'request'=d.request_id::text);
create or replace function public.test_finance(u uuid,op text,req uuid,v jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 p finance_policy; a ep_accounts; o money_orders; liability numeric; n bigint; units bigint; cost bigint; admin boolean;
 h text:=lower(v->>'hash'); res jsonb; tally bigint;
begin
 select * into strict p from finance_policy where id for update;
 insert into ep_accounts(owner) values(u) on conflict do nothing;
 select * into strict a from ep_accounts where owner=u for update;
 select coalesce(sum(available+held),0)*coalesce(nullif(p.gram_unit,0),100000) into liability from ep_accounts;
 admin:=coalesce(has_role(u,'admin'),false);
 select * into o from money_orders where id=req;
 if o.id is not null and o.owner<>u then raise exception 'invalid reference';end if;
 if op in ('withdraw','deposit') and o.id is not null and (o.kind<>op or o.amount is distinct from (v->>'amount')::bigint or o.address is distinct from v->>'address') then raise exception 'reference conflict';end if;
 if op='state' then
  for o in select * from money_orders where owner=u and status='pending' and not (kind='deposit' and master is null and gram_unit>0) and created_at<=now()-interval '15 minutes' loop
   perform test_finance(u,'expire',o.id,'{}');
  end loop;
 end if;
 if op='configure' then
  if not admin then raise exception 'forbidden';end if;
  update finance_policy set fee_bps=(v->>'fee')::int,minimum=(v->>'min')::int,ceiling=(v->>'max')::int,daily_ep=(v->>'daily')::int,
    withdrawals=(v->>'withdraw')::boolean,deposits=(v->>'deposit')::boolean where id returning * into p;
  insert into money_events(owner,ref,kind,details) values(u,req,'policy',v);
 elsif op='mission' and p.gram_unit>0 then raise exception 'use reward pools';
 elsif op='mission' and not exists(select from money_events where owner=u and kind='reward' and details->>'mission'='first') then
  if not exists(select from verified_matches where user_id=u and stage=0) then raise exception 'mission';end if;
  n:=100;
  if liability+n*100000>p.reserve_nano or coalesce((select sum(ep) from money_events where kind='reward' and created_at>=date_trunc('day',now(),'UTC')),0)+n>p.daily_ep then raise exception 'budget';end if;
  update ep_accounts set available=available+n where owner=u;
  insert into money_events(owner,ref,kind,ep,details) values(u,req,'reward',n,'{"mission":"first"}');
 elsif op in ('deposit','withdraw') and o.id is null then
  if (select count(*) from money_orders where owner=u and created_at>now()-interval '1 hour')>=10 then raise exception 'limit';end if;
  n:=(v->>'amount')::bigint;
  if coalesce(v->>'address','')!~'^0:[a-f0-9]{64}$' or n<=0 then raise exception 'address';end if;
  if op='withdraw' then
   if p.gram_unit>0 and (p.treasury is null or p.decimals is null or (p.master is null and (p.decimals<>9 or p.treasury is distinct from v->>'treasury' or p.treasury=v->>'address')) or (v->>'gramUnit')::bigint is distinct from p.gram_unit) then raise exception 'asset mismatch';end if;
   if (v->>'fee')::int is distinct from p.fee_bps or not p.withdrawals or n<p.minimum or n>p.ceiling or n>a.available or liability>(case when p.gram_unit=0 then p.reserve_nano else p.reserve_gram end) then raise exception 'insufficient';end if;
   units:=(n::numeric*coalesce(nullif(p.gram_unit,0),100000))::bigint;
   cost:=ceil(units::numeric*p.fee_bps/10000)::bigint;
   if units<=cost or (p.gram_unit>0 and mod((units-cost)::numeric*power(10::numeric,p.decimals),1000000000)<>0) then raise exception 'precision';end if;
   update ep_accounts set available=available-n,held=held+n where owner=u;
   insert into money_orders(id,owner,kind,amount,units,fee,address,status,master,treasury,gram_unit,jetton_units)
   values(req,u,op,n,units-cost,cost,v->>'address','pending',p.master,p.treasury,p.gram_unit,
    case when p.gram_unit>0 and p.master is not null then (units-cost)::numeric*power(10::numeric,p.decimals)/1000000000 end);
   insert into money_events(owner,ref,kind,ep) values(u,req,'reserve',-n);
  else
   if v->>'native'='true' and p.master is not null then raise exception 'asset mismatch';end if;
   if p.master is null and (p.gram_unit<=0 or p.decimals is distinct from 9 or v->>'treasury' is distinct from p.treasury
      or p.treasury=v->>'address' or p.gram_av is distinct from (v->>'rate')::int or mod(n,p.gram_av)<>0)
     then raise exception 'native configuration';end if;
   if not p.deposits or p.treasury is null or p.decimals is null or n>100000000 then raise exception 'inactive';end if;
   units:=n::numeric*power(10::numeric,p.decimals)/p.gram_av;
   if units*p.gram_av<>n::numeric*power(10::numeric,p.decimals) then raise exception 'precision';end if;
   insert into money_orders(id,owner,kind,amount,units,address,master,treasury,status,gram_unit,jetton_units)
    values(req,u,op,n,units,v->>'address',p.master,p.treasury,'pending',p.gram_unit,case when p.master is not null then units end);
   insert into money_events(owner,ref,kind) values(u,req,'pending');
  end if;
 elsif op in ('process','expire','fail','settle') then
  if o.id is null then raise exception 'order';end if;
  if o.gram_unit>0 and o.master is null and op='settle' and
    (v->>'comment' is distinct from 'MB:'||req::text or v->>'treasury' is distinct from o.treasury or o.treasury is null)
    then raise exception 'native receipt';end if;
  if o.gram_unit>0 and o.master is not null and op='settle' and (v->>'master' is distinct from o.master or v->>'treasury' is distinct from o.treasury or (v->>'jettonUnits')::numeric is distinct from o.jetton_units) then raise exception 'jetton';end if;
  if op='process' and o.status='pending' then
   if (o.kind='withdraw' and not p.withdrawals) or (o.kind='deposit' and not p.deposits) then raise exception 'paused';end if;
   update money_orders set status='processing' where id=req;
   insert into money_events(owner,ref,kind) values(u,req,'processing');
  elsif o.status in ('processing','pending') and op in ('expire','fail') then
   if op='expire' and (o.status<>'pending' or now()<o.created_at+interval '15 minutes') then raise exception 'not expired';end if;
   if o.kind='withdraw' then
    update ep_accounts set available=available+o.amount,held=held-o.amount where owner=u;
    insert into money_events(owner,ref,kind,ep) values(u,req,'refund',o.amount);
   end if;
   update money_orders set status=op where id=req;
   insert into money_events(owner,ref,kind) values(u,req,op);
  elsif op='settle' and (o.status='processing' or (o.status='pending' and o.kind='deposit' and o.master is null and o.gram_unit>0)) then
   if h is null or h!~'^[a-f0-9]{64}$' or (v->>'units')::bigint is distinct from o.units or v->>'address' is distinct from o.address or v->>'network' is distinct from 'testnet' then raise exception 'proof';end if;
   update money_orders set status='confirmed',hash=h where id=req;
   if o.kind='deposit' then
    if v->>'master' is distinct from o.master or v->>'treasury' is distinct from o.treasury then raise exception 'asset';end if;
    insert into genesis_wallet(owner,amber) values(u,o.amount) on conflict(owner) do update set amber=genesis_wallet.amber+excluded.amber;
    insert into money_events(owner,ref,kind,hash,details) values(u,req,'deposit',h,jsonb_build_object('units',o.units,'master',o.master));
    insert into money_events(owner,ref,kind,av,hash) values(u,req,'conversion',o.amount,h);
   else
    update ep_accounts set held=held-o.amount where owner=u;
    if o.gram_unit>0 then
     update finance_policy set reserve_gram=reserve_gram-o.units where id;
    else update finance_policy set reserve_nano=reserve_nano-o.units where id;end if;
    insert into money_events(owner,ref,kind,nano,hash) values(u,req,'withdraw',-o.units,h),(u,req,'fee',o.fee,h);
   end if;
  end if;
 end if;
 select * into a from ep_accounts where owner=u;
 select coalesce(sum(available+held),0) into tally from ep_accounts;
 select jsonb_build_object('av',coalesce((select amber from genesis_wallet where owner=u),0)::text,'ep',a.available::text,'held',a.held::text,
 'native',p.master is null and p.gram_unit>0 and p.decimals=9 and p.treasury is not null,
 'openDeposit',(select id from money_orders where owner=u and kind='deposit' and status in ('pending','processing') and master is null),
 'gramUnit',p.gram_unit,'min',p.minimum,'max',p.ceiling,'fee',p.fee_bps,'rate',p.gram_av,'withdraw',p.withdrawals,'deposit',p.deposits,'daily',p.daily_ep,
 'eligible',p.gram_unit=0 and exists(select from verified_matches where user_id=u and stage=0) and not exists(select from money_events where owner=u and kind='reward'),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',id,'ref',ref,'kind',kind,'av',av::text,'ep',ep::text,'nano',nano::text,'category',details->>'category','asset',case when exists(select 1 from money_orders mo where mo.id=z.ref and mo.gram_unit>0) then 'GRAM' else 'TON' end,'at',created_at,'hash',hash) order by created_at desc) from (select * from money_events where owner=u order by created_at desc,id limit 50 offset least(1000000,greatest(0,(v->>'offset')::int))) z),'[]'),
 'admin',case when admin then jsonb_build_object('reserve',(case when p.gram_unit=0 then p.reserve_nano else p.reserve_gram end)::text,'ep',tally::text,'pending',(select count(*) from money_orders where status in ('pending','processing') and kind='withdraw'),'deposits',(select coalesce(sum(av),0)::text from money_events where kind='conversion'),'withdrawn',(select coalesce(-sum(nano),0)::text from money_events e join money_orders mo on mo.id=e.ref where e.kind='withdraw' and (mo.gram_unit>0)=(p.gram_unit>0)),'fees',(select coalesce(sum(nano),0)::text from money_events e join money_orders mo on mo.id=e.ref where e.kind='fee' and (mo.gram_unit>0)=(p.gram_unit>0))) end) into res;
 return res;
end $$;
revoke all on function public.test_finance(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.test_finance(uuid,text,uuid,jsonb) to service_role;
commit;
