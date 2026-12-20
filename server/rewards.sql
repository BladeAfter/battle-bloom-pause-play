-- Isolated TESTNET only. Apply after alliance.sql. Integer budgets in nanoGRAM, rewards in EP.
begin;
create table if not exists public.reward_treasury(
 id boolean primary key default true check(id),paused boolean not null default true,
 fund bigint not null default 0 check(fund>=0),safety bigint not null default 0,
 development bigint not null default 0,minimum bigint not null default 0 check(minimum>=0),
 days int not null default 80 check(days between 1 and 3650),cap int not null default 0 check(cap>=0),
 runs int not null default 6 check(runs between 1 and 100),hp int not null default 100000 check(hp>0),
 pools int[] not null default '{60,30,10}',weights int[] not null default '{35,20,15,15,15}',
 shares int[] not null default '{50,20,20,10}',world int not null default 50 check(world between 0 and 100),
 check(cardinality(pools)=3 and array_position(pools,null) is null and 0<=all(pools) and pools[1]+pools[2]+pools[3]=100),
 check(cardinality(weights)=5 and array_position(weights,null) is null and 0<=all(weights) and weights[1]+weights[2]+weights[3]+weights[4]+weights[5]=100),
 check(cardinality(shares)=4 and array_position(shares,null) is null and 0<=all(shares) and shares[1]+shares[2]+shares[3]+shares[4]=100));
insert into public.reward_treasury(id) values(true) on conflict do nothing;
create table if not exists public.realized_revenue(
 receipt text primary key,kind text not null check(kind in ('ads','consumed','skin','pass','cosmetic')),
 nano bigint not null check(nano>0),created_at timestamptz not null default now(),allocation bigint[] not null);
create table if not exists public.reward_days(
 day date primary key,budgets bigint[] not null,unit bigint not null,cap int not null,runs int not null,
 boss int not null,max_hp int not null,hp int not null check(hp>=0),weights int[] not null,closed boolean not null default false);
create table if not exists public.reward_matches(
 id uuid primary key,owner uuid references public.profiles(user_id) not null,day date references public.reward_days(day) not null,
 started timestamptz not null default now(),roster jsonb not null,raid int not null,
 attempts int not null default 0,finished boolean not null default false,receipt jsonb,
 fingerprint text,points int not null default 0,alpha int not null default 0,world int not null default 0,event int not null default 0,
 damage int not null default 0,gp int not null default 0,eligible boolean not null default false,unique(owner,fingerprint));
-- Internal benchmark per consumed purchase portion. No wallet entries or accrual.
create or replace view public.reward_active_reference as
with tranches as (
 select a.owner,a.id,a.nano,r.days,p.gram_unit,p.fee_bps,
  (select count(distinct m.day) from public.reward_matches m
   where m.owner=a.owner and m.eligible and m.started>=a.created_at) active_days
 from public.av_consumption a cross join public.reward_treasury r cross join public.finance_policy p
)
select owner,sum(nano) as consumed_nano,
 sum(nano::numeric*least(days,active_days))/nullif(sum(nano),0) as weighted_active_days,
 days as reference_days,
 round(sum(nano)::numeric/nullif(days::numeric*gram_unit,0)*10000/nullif(10000-fee_bps,0)) as daily_reference_ep
from tranches group by owner,days,gram_unit,fee_bps;
revoke all on public.reward_active_reference from public,anon,authenticated;
grant select on public.reward_active_reference to service_role;
create index if not exists score_board on public.reward_matches(day,owner);
create index if not exists score_requests on public.reward_matches(owner,started desc);
alter table public.reward_treasury enable row level security;
alter table public.realized_revenue enable row level security;
alter table public.reward_days enable row level security;
alter table public.reward_matches enable row level security;
revoke all on public.reward_treasury,public.realized_revenue,public.reward_days,public.reward_matches from public,anon,authenticated,service_role;

-- Service accounting import only, after reconciliation of realized net income, never a deposit webhook.
create or replace function public.reward_income(reference_id text,source_kind text,value_nano bigint) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare r reward_treasury;parts bigint[];
begin
 perform 1 from finance_policy where gram_unit>0 for update;
 if not found or length(trim(reference_id))<8 or exists(select from money_orders where hash=lower(reference_id) or id::text=reference_id) then raise exception 'Receipt';end if;
 select * into strict r from reward_treasury for update;
 parts:=array(select floor(value_nano::numeric*share/100)::bigint from unnest(r.shares) share);
 parts[2]:=value_nano-parts[1]-parts[3]-parts[4];
 insert into realized_revenue(receipt,kind,nano,allocation) values(reference_id,source_kind,value_nano,parts) on conflict do nothing;
 if not found then
  if not exists(select from realized_revenue where receipt=reference_id and kind=source_kind and nano=value_nano) then raise exception 'Conflicting receipt';end if;
  return;
 end if;
 update reward_treasury set fund=fund+parts[1],safety=safety+parts[2],development=development+parts[3];
 update finance_policy set reserve_gram=reserve_gram+parts[1]+parts[2];
 update referral_budget set available=available+parts[4],updated_at=now();
end $$;

create or replace function public.reward_close() returns void
language plpgsql security definer set search_path=public,pg_temp set timezone='UTC' as $$
declare d reward_days;p finance_policy;r reward_treasury;paid bigint;owed numeric;
begin
 select * into strict p from finance_policy for update;
 select * into strict r from reward_treasury for update;
 for d in select * from reward_days where not closed and day<current_date order by day for update loop
  if r.paused then return;end if;
  select coalesce(sum(available+held),0)*p.gram_unit into owed from ep_accounts;
  if d.unit<>p.gram_unit or p.reserve_gram-owed-r.minimum<0 then return;end if;
  with grouped as (
    select owner,sum(points) normal,sum(alpha) alpha,sum(world) world,sum(event) event
    from reward_matches where day=d.day and eligible group by owner
  ), shares as (
    select owner,i,floor(d.budgets[i]*score/sum(score) over(partition by i)) gross from grouped,
    lateral unnest(array[normal,alpha,world,event]) with ordinality s(score,i) where score>0
  ), payouts as (
    select owner,i,least(gross,greatest(0,d.cap-sum(gross) over(partition by owner order by i)+gross))::bigint amount from shares
  ), ledger as (
    insert into money_events(owner,ref,kind,ep,details)
    select owner,gen_random_uuid(),'reward',amount,jsonb_build_object('mission',d.day::text||'-'||i,'day',d.day,'category',i)
    from payouts where amount>0 returning owner,ep
  ), balances as (
    insert into ep_accounts(owner,available) select owner,sum(ep) from ledger group by owner
    on conflict(owner) do update set available=ep_accounts.available+excluded.available returning owner
  ) select coalesce(sum(ep),0)*p.gram_unit into paid from ledger;
  if paid>p.reserve_gram-owed-r.minimum then raise exception 'Uncovered'; end if;
  update reward_treasury set fund=fund-paid;
  update reward_days set closed=true where day=d.day;
 end loop;
end $$;

create or replace function public.reward_action(u uuid,op text,v jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp set timezone='UTC' as $$
declare p finance_policy;r reward_treasury;d reward_days;m reward_matches;owed numeric;budget bigint;free_funds bigint;
 ident uuid:=(v->>'matchId')::uuid; out_data jsonb;eligible_run boolean;hit int:=0;contrib int:=0;level_id int;boss_share bigint;
begin
 select * into strict p from finance_policy for update;
 select * into strict r from reward_treasury for update;
 select coalesce(sum(available+held),0)*p.gram_unit into owed from ep_accounts;
 if op in ('admin','configure') then
  if not coalesce(has_role(u,'admin'),false) then raise exception 'Forbidden';end if;
  if op='configure' then
   if (v->>'unit')::bigint<>p.gram_unit and (exists(select from ep_accounts where available+held>0)
      or exists(select from referral_commissions where status in ('pending','review','approved'))
      or exists(select from reward_days where not closed) or exists(select from money_orders where status in ('processing','pending'))) then raise exception 'Open liabilities';end if;
   update finance_policy set gram_unit=(v->>'unit')::bigint,gram_av=(v->>'rate')::int,daily_ep=(v->>'daily')::bigint where id returning * into p;
   update reward_treasury set paused=(v->>'paused')::boolean,days=(v->>'days')::int,cap=(v->>'cap')::int,
     minimum=(v->>'minimum')::bigint,runs=(v->>'runs')::int,hp=(v->>'hp')::int,world=(v->>'world')::int,
     pools=array(select jsonb_array_elements_text(v->'pools')::int),weights=array(select jsonb_array_elements_text(v->'weights')::int),
     shares=array(select jsonb_array_elements_text(v->'shares')::int) returning * into r;
   if not r.paused and p.gram_unit=0 then raise exception 'Asset';end if;
   insert into money_events(owner,ref,kind,details) values(u,gen_random_uuid(),'economy_policy',v);
  end if;
  return to_jsonb(r)||jsonb_build_object('reserve',p.reserve_gram,'owed',owed,'unit',p.gram_unit,'rate',p.gram_av,'daily',p.daily_ep,
    'revenue',(select coalesce(sum(nano),0) from realized_revenue),'active',(select count(distinct owner) from reward_matches where day=current_date),
    'paid',(select coalesce(sum(ep),0) from money_events where kind='reward' and details?'day'),
    'target',(select coalesce(sum(round(nano::numeric/nullif(r.days*p.gram_unit::numeric,0)*10000/(10000-p.fee_bps))),0)
      from (select sum(nano) nano from av_consumption group by owner) spent));
 end if;
 if p.gram_unit=0 then raise exception 'GRAM disabled';end if;
 if op in ('state','begin') then perform reward_close();select * into strict r from reward_treasury;end if;
 select * into d from reward_days where day=current_date;
 if not found then
  free_funds:=least(r.fund,greatest(0,p.reserve_gram-r.minimum-(select coalesce(sum(available+held),0)*p.gram_unit from ep_accounts)));
  budget:=case when r.paused then 0 else least(p.daily_ep,free_funds/p.gram_unit) end;
  boss_share:=budget*r.pools[2]/100;
  insert into reward_days values(current_date,array[budget*r.pools[1]/100,boss_share-boss_share*r.world/100,boss_share*r.world/100,budget*r.pools[3]/100],
    p.gram_unit,r.cap,r.runs,(current_date-date '2020-01-01')%10,r.hp,r.hp,r.weights,false) returning * into d;
 end if;
 if op='state' then
  with totals as (select owner,sum(world) score,sum(damage) dmg,
    sum(world)/sum(sum(world)) over() share from reward_matches where day=current_date and world>0 group by owner),
  standings as (
    select owner, rank() over(order by score desc) pos from totals
    join public.profiles player on player.user_id=owner
    where not public.has_role(owner,'admin') and lower(trim(player.nickname)) <> 'henrynftnews'
  ),
  board as (select * from totals left join standings using(owner)),
  mine as (select * from reward_matches where owner=u and day=current_date)
  select jsonb_build_object('gp',coalesce((select gp from mine where receipt is not null order by started desc limit 1),0),
   'weights',d.weights,'today',(select coalesce(sum(ep),0) from money_events where owner=u and kind='reward' and created_at>=current_date),
   'balance',coalesce((select available::text from ep_accounts where owner=u),'0'),'runs',(select count(*) from mine where eligible),
   'limit',d.runs,'cap',d.cap,'paused',r.paused or d.budgets='{0,0,0,0}'::bigint[],'seconds',ceil(extract(epoch from (current_date+1)::timestamptz-now())),
   'history',coalesce((select jsonb_agg(jsonb_build_object('amount',ep,'day',details->>'day','pool',(array['Batalhas','Chefões','Chefão mundial','Eventos'])[(details->>'category')::int]))
     from (select * from money_events where owner=u and kind='reward' and details?'day' order by created_at desc limit 20) e),'[]'),
   'boss',jsonb_build_object('index',d.boss,'hp',d.hp,'max',d.max_hp,'damage',coalesce(dmg,0),'rank',coalesce(pos,0),
    'pool',d.budgets[3],'share',round(coalesce(share,0)*100,2),'estimate',least(d.cap,floor(d.budgets[3]*coalesce(share,0)))))
    into out_data from (select 1) a left join board on owner=u;
  return out_data;
 end if;
 if op='begin' then
  if (select count(*) from reward_matches where owner=u and started>now()-interval '1 minute')>=8 then raise exception 'Rate';end if;
  if (v->>'raid')::int<>-1 and ((v->>'raid')::int<>d.boss or d.hp=0) then raise exception 'Boss ended';end if;
  if exists(select from reward_matches where id=ident and owner=u) then return '{}';end if;
  update reward_matches set finished=true where owner=u and not finished;
  insert into reward_matches(id,owner,day,roster,raid) values(ident,u,current_date,v->'roster',(v->>'raid')::int);
  return '{}';
 end if;
 select * into strict m from reward_matches where owner=u and id=ident and roster=v->'roster' for update;
 if m.receipt is not null then return jsonb_build_object('duplicate',true,'reward',0);end if;
 if m.finished or m.started<now()-interval '30 minutes' then raise exception 'Inactive';end if;
 if op='guard' and m.attempts<3 then
  update reward_matches set attempts=attempts+1 where id=ident;
  return jsonb_build_object('raid',m.raid,'weights',d.weights);
 end if;
 if op<>'finish' or m.attempts<1 or extract(epoch from now()-m.started)+3<(v->>'ticks')::numeric/40 then raise exception 'Replay';end if;
 level_id:=(v->>'stage')::int;
 if m.raid=-1 and not (v->>'loss')::boolean then
  perform set_config('request.jwt.claim.sub',u::text,true);
  out_data:=record_verified_victory(ident,level_id,(v->>'actions')::int);
  if (out_data->>'duplicate')::boolean then raise exception 'Duplicate';end if;
 else out_data:=jsonb_build_object('duplicate',false,'reward',0,'raid',m.raid>=0);end if;
 insert into garden_results(owner,match,kills,won) values(u,ident,(v->>'kills')::int,not (v->>'loss')::boolean);
 eligible_run:=m.day=current_date and not r.paused and (v->>'energy')::int>=100
  and (select count(*) from reward_matches where owner=u and day=current_date and eligible)<d.runs
  and not exists(select from referral_profiles where owner=u and blocked)
  and not exists(select from reward_matches where owner=u and fingerprint=v->>'fingerprint');
 if eligible_run and m.raid>=0 and d.hp>0 then
  hit:=least(d.hp,(v->>'boss')::int);
  contrib:=floor((v->>'contribution')::numeric*hit/greatest(1,(v->>'boss')::int));
  if contrib>0 then update reward_days set hp=hp-hit where day=d.day;else hit:=0;end if;
 end if;
 m.points:=case when eligible_run and m.raid=-1 then (v->>'score')::int else 0 end;
 m.alpha:=case when eligible_run and m.raid=-1 and (level_id+1)%10=0 then (v->>'contribution')::int else 0 end;
 m.event:=case when (v->>'event')::boolean then m.points else 0 end;
 eligible_run:=m.points+m.alpha+contrib>0;
 out_data:=out_data||jsonb_build_object('points',m.points+m.alpha+contrib,'damage',hit,'gp',v->'gp','bonus',case when m.points>0 then (v->>'bonus')::int else 0 end);
 update reward_matches set finished=true,receipt=out_data,points=m.points,world=contrib,alpha=m.alpha,event=m.event,damage=hit,
  eligible=eligible_run,fingerprint=case when eligible_run then v->>'fingerprint' end,gp=(v->>'gp')::int where id=ident;
 return out_data;
end $$;
revoke execute on function public.record_verified_victory(uuid,int,int) from public,anon,authenticated;
revoke all on function public.reward_action(uuid,text,jsonb),public.reward_income(text,text,bigint),public.reward_close() from public,anon,authenticated;
grant execute on function public.reward_action(uuid,text,jsonb),public.reward_income(text,text,bigint),public.reward_close() to service_role;
commit;
