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
insert into public.finance_policy(id) values(true) on conflict do nothing;
create table if not exists public.ep_accounts(owner uuid primary key references public.profiles(user_id),available bigint not null default 0 check(available between 0 and 9007199254740991),held bigint not null default 0 check(held>=0));
create table if not exists public.money_orders(
 id uuid primary key, owner uuid not null references public.ep_accounts(owner),kind text not null check(kind in ('deposit','withdraw')),
 amount bigint not null check(amount>0), units bigint not null, fee bigint not null default 0,
 address text not null, master text, treasury text, status text not null,
 hash text unique, created_at timestamptz not null default now());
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
 select coalesce(sum(available+held),0)*100000 into liability from ep_accounts;
 admin:=coalesce(has_role(u,'admin'),false);
 select * into o from money_orders where id=req;
 if o.id is not null and o.owner<>u then raise exception 'invalid reference';end if;
 if op='state' then
  for o in select * from money_orders where owner=u and status='pending' and created_at<=now()-interval '15 minutes' loop
   perform test_finance(u,'expire',o.id,'{}');
  end loop;
 end if;
 if op='configure' then
  if not admin then raise exception 'forbidden';end if;
  update finance_policy set fee_bps=(v->>'fee')::int,minimum=(v->>'min')::int,ceiling=(v->>'max')::int,daily_ep=(v->>'daily')::int,
    withdrawals=(v->>'withdraw')::boolean,deposits=(v->>'deposit')::boolean where id returning * into p;
  insert into money_events(owner,ref,kind,details) values(u,req,'policy',v);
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
   if (v->>'fee')::int is distinct from p.fee_bps or not p.withdrawals or n<p.minimum or n>p.ceiling or n>a.available or liability>p.reserve_nano then raise exception 'insufficient';end if;
   cost:=n*10*p.fee_bps;
   update ep_accounts set available=available-n,held=held+n where owner=u;
   insert into money_orders(id,owner,kind,amount,units,fee,address,status) values(req,u,op,n,n*100000-cost,cost,v->>'address','pending');
   insert into money_events(owner,ref,kind,ep) values(u,req,'reserve',-n);
  else
   if not p.deposits or p.master is null or p.treasury is null or p.decimals is null or n>100000000 then raise exception 'inactive';end if;
   units:=n::numeric*power(10::numeric,p.decimals)/p.gram_av;
   if units*p.gram_av<>n::numeric*power(10::numeric,p.decimals) then raise exception 'precision';end if;
   insert into money_orders(id,owner,kind,amount,units,address,master,treasury,status) values(req,u,op,n,units,v->>'address',p.master,p.treasury,'pending');
   insert into money_events(owner,ref,kind) values(u,req,'pending');
  end if;
 elsif op in ('process','expire','fail','settle') then
  if o.id is null then raise exception 'order';end if;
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
  elsif op='settle' and o.status='processing' then
   if h is null or h!~'^[a-f0-9]{64}$' or (v->>'units')::bigint is distinct from o.units or v->>'address' is distinct from o.address or v->>'network' is distinct from 'testnet' then raise exception 'proof';end if;
   update money_orders set status='confirmed',hash=h where id=req;
   if o.kind='deposit' then
    if v->>'master' is distinct from o.master or v->>'treasury' is distinct from o.treasury then raise exception 'asset';end if;
    insert into genesis_wallet(owner,amber) values(u,o.amount) on conflict(owner) do update set amber=genesis_wallet.amber+excluded.amber;
    insert into money_events(owner,ref,kind,hash,details) values(u,req,'deposit',h,jsonb_build_object('units',o.units,'master',o.master));
    insert into money_events(owner,ref,kind,av,hash) values(u,req,'conversion',o.amount,h);
   else
    update ep_accounts set held=held-o.amount where owner=u;
    update finance_policy set reserve_nano=reserve_nano-o.units where id;
    insert into money_events(owner,ref,kind,nano,hash) values(u,req,'withdraw',-o.units,h),(u,req,'fee',o.fee,h);
   end if;
  end if;
 end if;
 select * into a from ep_accounts where owner=u;
 select coalesce(sum(available+held),0) into tally from ep_accounts;
 select jsonb_build_object('av',coalesce((select amber from genesis_wallet where owner=u),0)::text,'ep',a.available::text,'held',a.held::text,
 'min',p.minimum,'max',p.ceiling,'fee',p.fee_bps,'rate',p.gram_av,'withdraw',p.withdrawals,'deposit',p.deposits,'daily',p.daily_ep,
 'eligible',exists(select from verified_matches where user_id=u and stage=0) and not exists(select from money_events where owner=u and kind='reward'),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',id,'ref',ref,'kind',kind,'av',av::text,'ep',ep::text,'nano',nano::text,'at',created_at,'hash',hash) order by created_at desc) from (select * from money_events where owner=u order by created_at desc,id limit 50 offset least(1000000,greatest(0,(v->>'offset')::int))) z),'[]'),
 'admin',case when admin then jsonb_build_object('reserve',p.reserve_nano::text,'ep',tally::text,'pending',(select count(*) from money_orders where status in ('pending','processing') and kind='withdraw'),'deposits',(select coalesce(sum(av),0)::text from money_events where kind='conversion'),'withdrawn',(select coalesce(-sum(nano),0)::text from money_events where kind='withdraw'),'fees',(select coalesce(sum(nano),0)::text from money_events where kind='fee')) end) into res;
 return res;
end $$;
revoke all on function public.test_finance(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.test_finance(uuid,text,uuid,jsonb) to service_role;
commit;
