-- Membership and read-only reporting, independent of the test wallet. Only signed Telegram sign-in can register a member.
begin;
create table if not exists public.referral_profiles(
 owner uuid primary key references public.profiles(user_id), telegram_user_id bigint unique not null check(telegram_user_id>0),
 code text unique not null check(code ~ '^[A-Z0-9]{8}$'), parent uuid references public.referral_profiles(owner),
 blocked boolean not null default false, created_at timestamptz not null default now(),
 last_seen timestamptz not null default now(),window_at timestamptz not null default now(),requests int not null default 0,check(parent<>owner));
create index if not exists referrals_by_parent on public.referral_profiles(parent);
create table if not exists public.referral_budget(
 id boolean primary key default true check(id), enabled boolean not null default false,
 rates int[] not null default '{300,200,100}', check(array_length(rates,1)=3 and array_position(rates,null) is null and 0<=all(rates) and rates[1]+rates[2]+rates[3]<=600),
 available bigint not null default 0 check(available>=0), reserved bigint not null default 0 check(reserved>=0),
 distributed bigint not null default 0 check(distributed>=0), maximum bigint not null default 0 check(maximum>=0),
 daily_limit int not null default 0 check(daily_limit>=0), minimum_wins int not null default 1 check(minimum_wins>=1),
 delay_hours int not null default 24 check(delay_hours between 1 and 8760),updated_at timestamptz not null default now());
insert into public.referral_budget(id) values(true) on conflict do nothing;
create table if not exists public.referral_commissions(
 id uuid primary key default gen_random_uuid(),beneficiary uuid not null references public.referral_profiles(owner),
 referred uuid not null references public.referral_profiles(owner),source_id uuid not null,
 level int not null check(level between 1 and 3),bps int not null check(bps between 1 and 600),eligible bigint not null check(eligible>0),
 amount bigint not null check(amount>0),currency text not null default 'EP' check(currency='EP'),unit bigint not null check(unit>0),
 status text not null default 'pending' check(status in ('pending','review','approved','credited','rejected')),
 created_at timestamptz not null default now(),after_at timestamptz not null, approved_at timestamptz,credited_at timestamptz,
 unique(source_id,level),unique(source_id,beneficiary),check(referred<>beneficiary));
create index if not exists referral_history on public.referral_commissions(beneficiary,created_at desc);
create index if not exists referral_review on public.referral_commissions(status,created_at);
create table if not exists public.alliance_audit(id uuid primary key default gen_random_uuid(),actor uuid,action text not null,detail jsonb,created_at timestamptz not null default now());
alter table public.referral_profiles enable row level security;
alter table public.referral_budget enable row level security;
alter table public.referral_commissions enable row level security;

alter table public.alliance_audit enable row level security;
revoke all on public.referral_profiles,public.referral_budget,public.referral_commissions,public.alliance_audit from public,anon,authenticated,service_role;

create or replace function public.alliance_join(u uuid,tg bigint,invitation text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare candidate text; inviter uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended(u::text,42));
 if exists(select from referral_profiles where owner=u and telegram_user_id=tg) then
  update referral_profiles set last_seen=now() where owner=u;return;
 end if;
 if exists(select from referral_profiles where owner=u or telegram_user_id=tg) then raise exception 'Identity conflict'; end if;
 -- Parent must already exist. No operation ever updates an edge.
 select owner into inviter from referral_profiles where code=invitation and not blocked and owner<>u and telegram_user_id<>tg;
 loop
  select string_agg(substr('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',1+(('x'||substr(md5(gen_random_uuid()::text),1,6))::bit(24)::int%36),1),'') into candidate from generate_series(1,8);
  insert into referral_profiles(owner,telegram_user_id,code,parent) values(u,tg,candidate,inviter) on conflict(code) do nothing;
  exit when found;
 end loop;
 insert into alliance_audit values(gen_random_uuid(),u,'join',jsonb_build_object('parent',inviter),now());
end $$;

create or replace function public.alliance(u uuid,op text,v jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp set timezone='UTC' as $$
declare b referral_budget;m referral_profiles;result jsonb;
begin
 if op in ('state','code') then
  update referral_profiles set requests=case when window_at<now()-interval '1 minute' then 1 else requests+1 end,
    window_at=case when window_at<now()-interval '1 minute' then now() else window_at end,last_seen=now()
    where owner=u and telegram_user_id=(v->>'tg')::bigint and not blocked returning * into strict m;
  if m.requests>30 then raise exception 'Slow down';end if;
  if op='code' then return jsonb_build_object('code',m.code); end if;
  select * into strict b from referral_budget;
  with recursive network as (
   select owner,created_at,last_seen,blocked,1 lvl from referral_profiles where parent=u
   union all select r.owner,r.created_at,r.last_seen,r.blocked,n.lvl+1 from referral_profiles r join network n on r.parent=n.owner where n.lvl<3
  ), rows as (
   select n.created_at joined,n.lvl,n.blocked,n.last_seen,rc.eligible,rc.amount,rc.status,coalesce(rc.created_at,n.created_at) stamp,n.owner,rc.id
    from network n left join referral_commissions rc on rc.referred=n.owner and rc.beneficiary=u
  ) select jsonb_build_object('code',m.code,'enabled',b.enabled,
    'tiers',(select jsonb_agg(jsonb_build_object('bps',b.rates[i],'players',(select count(*) from network where lvl=i),
       'volume',coalesce((select sum(eligible) from rows where lvl=i and status<>'rejected'),0)::text,
       'approved',coalesce((select sum(amount) from rows where lvl=i and status in ('approved','credited')),0)::text) order by i) from generate_series(1,3) i),
    'active',(select count(*) from network where not blocked and last_seen>now()-interval '7 days'),
    'pending',coalesce((select sum(amount) from rows where status in ('pending','review')),0)::text,
    'approved',coalesce((select sum(amount) from rows where status='approved'),0)::text,
    'credited',coalesce((select sum(amount) from rows where status='credited'),0)::text,
    'history',coalesce((select jsonb_agg(jsonb_build_object('at',joined,'level',lvl,'active',not blocked and last_seen>now()-interval '7 days',
     'eligible',eligible::text,'amount',amount::text,'status',status) order by stamp desc,owner,id) from
     (select * from rows where (v->>'tier')::int=0 or lvl=(v->>'tier')::int order by stamp desc,owner,id limit 30 offset (v->>'offset')::int) h),'[]')) into result;
  return result;
 end if;
 raise exception 'Unknown operation';
end $$;
revoke all on function public.alliance_join(uuid,bigint,text),public.alliance(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.alliance_join(uuid,bigint,text),public.alliance(uuid,text,jsonb) to service_role;
commit;
