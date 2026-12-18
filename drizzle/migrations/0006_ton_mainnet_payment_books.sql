create table public.ton_accounts(user_id uuid primary key references public.profiles(user_id), av bigint not null default 0 check(av>=0), ep bigint not null default 0 check(ep>=0), held bigint not null default 0 check(held>=0));
create table public.ton_orders(id uuid primary key, user_id uuid not null references public.profiles(user_id), kind text not null check(kind in ('deposit','withdraw')), amount bigint not null check(amount>0), nano bigint not null check(nano>0), address text not null check(address ~ '^0:[a-f0-9]{64}$'), treasury text not null check(treasury ~ '^0:[a-f0-9]{64}$'), status text not null default 'pending' check(status in ('pending','processing','confirmed','rejected')), hash text unique, created_at timestamptz not null default now());
create index ton_orders_owner_created on public.ton_orders(user_id,created_at desc,id);
create index ton_orders_pending on public.ton_orders(status,created_at,id);
create unique index ton_one_open_order on public.ton_orders(user_id,kind) where status in ('pending','processing');
create table public.ton_events(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(user_id),ref uuid not null references public.ton_orders(id),kind text not null,av bigint not null default 0,ep bigint not null default 0,nano bigint not null default 0,hash text,created_at timestamptz not null default now(),unique(ref,kind));
create index ton_events_owner_created on public.ton_events(user_id,created_at desc,id);
create index ton_events_ref on public.ton_events(ref);
grant select on public.ton_accounts,public.ton_orders,public.ton_events to authenticated;
grant all on public.ton_accounts,public.ton_orders,public.ton_events to service_role;
alter table public.ton_accounts enable row level security; alter table public.ton_orders enable row level security; alter table public.ton_events enable row level security;
create policy ton_accounts_read on public.ton_accounts for select to authenticated using(user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy ton_orders_read on public.ton_orders for select to authenticated using(user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy ton_events_read on public.ton_events for select to authenticated using(user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create function public.ton_finance(u uuid,op text,req uuid,v jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare a public.ton_accounts; o public.ton_orders; n bigint; x bigint; res jsonb; is_admin boolean;
begin
 insert into ton_accounts(user_id) values(u) on conflict do nothing;
 select * into strict a from ton_accounts where user_id=u for update;
 is_admin:=coalesce(public.has_role(u,'admin'),false);
 select * into o from ton_orders where id=req for update;
 if op in ('deposit','withdraw') then
  n:=(v->>'amount')::bigint; x:=(v->>'nano')::bigint;
  if n<=0 or x<=0 or coalesce(v->>'address','')!~'^0:[a-f0-9]{64}$' or coalesce(v->>'treasury','')!~'^0:[a-f0-9]{64}$' or v->>'address'=v->>'treasury' then raise exception 'invalid order'; end if;
  if (op='deposit' and (n>100000000 or x::numeric*10000<>n::numeric*1000000000)) or (op='withdraw' and (n>1000000000 or x::numeric<>n::numeric*100000)) then raise exception 'invalid conversion'; end if;
  if o.id is not null then
   if o.user_id<>u or o.kind<>op or o.amount<>n or o.nano<>x or o.address<>v->>'address' or o.treasury<>v->>'treasury' then raise exception 'reference conflict'; end if;
  else
   if op='withdraw' then
    if a.ep<n then raise exception 'insufficient balance'; end if;
    update ton_accounts set ep=ep-n,held=held+n where user_id=u;
   end if;
   insert into ton_orders(id,user_id,kind,amount,nano,address,treasury) values(req,u,op,n,x,v->>'address',v->>'treasury');
   insert into ton_events(user_id,ref,kind,ep) values(u,req,case when op='deposit' then 'pending' else 'reserve' end,case when op='withdraw' then -n else 0 end);
  end if;
 elsif op in ('process','reject') then
  if not is_admin or o.id is null or o.kind<>'withdraw' then raise exception 'forbidden'; end if;
  if o.status='pending' then
   if op='process' then update ton_orders set status='processing' where id=req;
   else
    update ton_accounts set ep=ep+o.amount,held=held-o.amount where user_id=o.user_id;
    update ton_orders set status='rejected' where id=req;
    insert into ton_events(user_id,ref,kind,ep) values(o.user_id,req,'refund',o.amount);
   end if;
  elsif not (op='process' and o.status='processing') and not(op='reject' and o.status='rejected') then raise exception 'invalid state'; end if;
 elsif op='settle' then
  if o.id is null or o.user_id<>u then raise exception 'invalid receipt'; end if;
  if o.status<>'confirmed' then
   if o.status not in ('pending','processing') or (o.kind='withdraw' and o.status<>'processing') or coalesce(v->>'hash','')!~'^[a-f0-9]{64}$' or (v->>'nano')::bigint is distinct from o.nano or v->>'address' is distinct from o.address or v->>'treasury' is distinct from o.treasury or v->>'network' is distinct from 'mainnet' or v->>'comment' is distinct from 'MB:'||o.id::text then raise exception 'invalid receipt'; end if;
   update ton_orders set status='confirmed',hash=v->>'hash' where id=req;
   if o.kind='deposit' then
    update ton_accounts set av=av+o.amount where user_id=u;
    insert into ton_events(user_id,ref,kind,av,nano,hash) values(u,req,'deposit',o.amount,o.nano,v->>'hash');
   else
    update ton_accounts set held=held-o.amount where user_id=u;
    insert into ton_events(user_id,ref,kind,nano,hash) values(u,req,'withdraw',-o.nano,v->>'hash');
   end if;
  elsif o.hash is distinct from v->>'hash' then raise exception 'receipt conflict'; end if;
 elsif op<>'state' then raise exception 'unknown operation'; end if;
 select * into a from ton_accounts where user_id=u;
 select jsonb_build_object('av',a.av::text,'ep',a.ep::text,'held',a.held::text,'native',true,'openDeposit',(select id from ton_orders where user_id=u and kind='deposit' and status='pending'),'gramUnit',100000,'fee',0,'min',1,'max',1000000000,'daily',0,'deposit',false,'withdraw',false,'eligible',false,'rate',10000,'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'ref',e.ref,'kind',e.kind,'av',e.av::text,'ep',e.ep::text,'nano',e.nano::text,'hash',e.hash,'asset','TON','at',e.created_at) order by e.created_at desc,e.id) from (select * from ton_events where user_id=u order by created_at desc,id limit 50 offset least(1000000,greatest(0,coalesce((v->>'offset')::int,0)))) e),'[]'::jsonb),'admin',case when is_admin then jsonb_build_object('reserve','0','ep',(select coalesce(sum(ep+held),0)::text from ton_accounts),'pending',(select count(*) from ton_orders where kind='withdraw' and status in ('pending','processing')),'fees','0','deposits',(select coalesce(sum(av),0)::text from ton_events where kind='deposit'),'withdrawn',(select coalesce(-sum(nano),0)::text from ton_events where kind='withdraw')) else null end) into res;
 return res;
end $$;
revoke all on function public.ton_finance(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ton_finance(uuid,text,uuid,jsonb) to service_role;