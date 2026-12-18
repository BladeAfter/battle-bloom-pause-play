-- Install after player.sql. Does not require financial services.
begin;
create table if not exists public.mission_policy(
 id boolean primary key default true check(id), dna int not null default 2 check(dna between 1 and 20));
insert into public.mission_policy(id) values(true) on conflict do nothing;
create table if not exists public.mission_members(
 owner uuid primary key references public.profiles(user_id), telegram_user_id bigint not null unique,
 mission_id text not null default 'bloom-ambassador' check(mission_id='bloom-ambassador'),
 verification_status text not null default 'unverified' check(verification_status in ('verified','inactive','unavailable','unverified')),
 last_verified_at timestamptz,last_claim_at timestamptz,consecutive_verified_days int not null default 0,
 total_claimed_dna bigint not null default 0, created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 pending_check uuid, check_at timestamptz, attempts int not null default 0, window_at timestamptz not null default now());
create table if not exists public.mission_claims(
 owner uuid references public.mission_members(owner), mission_id text not null, claim_date date not null,
 amount int not null check(amount>0),created_at timestamptz not null default now(),primary key(owner,mission_id,claim_date));
create table if not exists public.mission_audit(
 id uuid primary key default gen_random_uuid(),actor uuid not null, dna int not null,created_at timestamptz not null default now());
alter table public.mission_members enable row level security;
alter table public.mission_policy enable row level security;
alter table public.mission_claims enable row level security;
alter table public.mission_audit enable row level security;
revoke all on public.mission_members, public.mission_policy,public.mission_claims,public.mission_audit from public,anon,authenticated,service_role;

create or replace function public.ambassador(u uuid,tg bigint,op text,nonce uuid,verdict text,price int)
returns jsonb language plpgsql security definer set search_path=public,pg_temp set timezone='UTC' as $$
declare
 m mission_members; reward int; credited int:=0; total int; stamp timestamptz:=clock_timestamp(); today date:=stamp::date;
begin
 if op in ('admin','configure') then
  if not coalesce(has_role(u,'admin'),false) then raise exception 'Forbidden';end if;
  if op='configure' then
    update mission_policy set dna=price where id;
    insert into mission_audit(actor,dna) values(u,price);
  end if;
  return jsonb_build_object('dna',(select dna from mission_policy where id),
    'today',(select coalesce(sum(amount),0) from mission_claims where claim_date=today),
    'total',(select coalesce(sum(amount),0) from mission_claims),
    'players',(select count(*) from mission_members where verification_status='verified' and last_verified_at::date=today),
    'used',(select coalesce(-sum(amount),0) from economy_ledger where resource='dna_samples' and amount<0 and created_at>=today));
 end if;
 if tg is null or tg<1 or nonce is null then raise exception 'Telegram required';end if;
 insert into mission_members(owner,telegram_user_id) values(u,tg) on conflict(owner) do nothing;
 select * into strict m from mission_members where owner=u and telegram_user_id=tg for update;
 if op='begin' then
  if m.window_at<=stamp-interval '1 minute' then m.attempts:=0;m.window_at:=stamp;end if;
  if m.attempts>=10 or (m.pending_check is not null and m.check_at>stamp-interval '8 seconds') then raise exception 'Busy';end if;
  update mission_members set pending_check=nonce,check_at=stamp,attempts=m.attempts+1,window_at=m.window_at where owner=u;
  return '{}'::jsonb;
 end if;
 if op not in ('verify','claim') or m.pending_check is distinct from nonce or m.check_at<stamp-interval '12 seconds'
    or m.check_at::date<>today then raise exception 'Stale verification';end if;
 select dna into strict reward from mission_policy where id;
 if verdict='verified' then
  m.consecutive_verified_days:=case when m.last_verified_at::date=today then greatest(1,m.consecutive_verified_days)
    when m.last_verified_at::date=today-1 then m.consecutive_verified_days+1 else 1 end;
  m.last_verified_at:=stamp;
  if op='claim' then
   insert into mission_claims values(u,m.mission_id,today,reward,stamp) on conflict do nothing;
   if found then
    credited:=reward;
    update profiles set dna_samples=dna_samples+reward, updated_at=stamp where user_id=u;
    insert into economy_ledger(user_id,operation,resource,amount,reference) values(u,'ambassador','dna_samples',reward,today::text);
    m.last_claim_at:=stamp;
   end if;
  end if;
 elsif verdict='inactive' then
  m.consecutive_verified_days:=0;
  if m.last_verified_at is null then verdict:='unverified';end if;
 else verdict:='unavailable';
 end if;
 update mission_members set updated_at=stamp,pending_check=null,verification_status=verdict,
   last_verified_at=m.last_verified_at,last_claim_at=m.last_claim_at,
   consecutive_verified_days=m.consecutive_verified_days,total_claimed_dna=total_claimed_dna+credited where owner=u;
 select dna_samples into total from profiles where user_id=u;
 return jsonb_build_object('status',verdict,'claimed',coalesce(m.last_claim_at::date=today,false),
 'streak',m.consecutive_verified_days,'reward',reward,'credited',credited,'dna',total,
 'seconds',ceil(extract(epoch from (today+1)::timestamptz-stamp)),
 'wins',(select count(*) from verified_matches where user_id=u),
 'todayWins',(select count(*) from verified_matches where user_id=u and created_at>=today),
 'lastBoss',(select last_boss from profiles where user_id=u));
end $$;
revoke all on function public.ambassador(uuid,bigint,text,uuid,text,int) from public,anon,authenticated;
grant execute on function public.ambassador(uuid,bigint,text,uuid,text,int) to service_role;
commit;
