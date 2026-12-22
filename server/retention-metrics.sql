-- Lovable Cloud. First-day, informational client milestones; never proof of gameplay.
begin;
create table public.guardian_signals(
 owner uuid references public.profiles(user_id) on delete cascade,
 event text check(event in ('loaded','battle','planted','stage2')),
 occurred timestamptz not null default now(),
 ms integer not null check(ms between 0 and 600000),
 primary key(owner,event)
);
alter table public.guardian_signals enable row level security;
revoke all on public.guardian_signals from public,anon,authenticated,service_role;
create function public.guardian_signal(u uuid, events jsonb)
returns void language sql security definer set search_path=public,pg_temp as $$
 insert into guardian_signals(owner,event,ms)
 select u,e.event,e.ms from jsonb_to_recordset(events) as e(event text,ms int)
 where jsonb_array_length(events) between 1 and 4 and exists(
   select from profiles p join auth.users a on p.user_id=a.id
   where p.user_id=u and p.starter_journey and p.created_at>now()-interval '24 hours'
   and a.raw_app_meta_data->>'telegram_id' ~ '^[1-9][0-9]*$'
   and coalesce(a.raw_app_meta_data->>'telegram_is_bot','false')='false')
 on conflict do nothing
$$;
revoke all on function public.guardian_signal(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.guardian_signal(uuid,jsonb) to service_role;

-- One row per UTC signup date. Incomplete return days remain null.
-- The function only exposes counts and medians, no identifiers or chat data.
create function public.guardian_retention(since_day date)
returns table(cohort date, entries bigint, loaded bigint, typical_load_ms numeric, battles bigint,
 planted bigint, first_wins bigint, stage_two bigint, d1_pct numeric, d3_pct numeric, d7_pct numeric)
language sql stable security definer set search_path=public,pg_temp set timezone='UTC' as $$
 with players as (
   select p.user_id id,p.created_at,p.created_at::date d from profiles p join auth.users a on a.id=p.user_id
   where p.starter_journey and p.created_at>=since_day
    and a.raw_app_meta_data->>'telegram_id' ~ '^[1-9][0-9]*$'
    and coalesce(a.raw_app_meta_data->>'telegram_is_bot','false')='false'
 ), history as (
   select p.d,p.id,
     (select ms from guardian_signals where owner=p.id and event='loaded') as load_ms,
     exists(select from guardian_signals where owner=p.id and event='battle') as battled,
     exists(select from guardian_signals where owner=p.id and event='planted') as placed,
     exists(select from verified_matches where user_id=p.id and stage=0 and created_at<p.created_at+interval '24 hours') as won,
     exists(select from guardian_signals where owner=p.id and event='stage2') as advanced,
     exists(select from bloom_sessions where player=p.id and started>=p.d+1 and started<p.d+2) as r1,
     exists(select from bloom_sessions where player=p.id and started>=p.d+3 and started<p.d+4) as r3,
     exists(select from bloom_sessions where player=p.id and started>=p.d+7 and started<p.d+8) as r7
   from players p
 )
 select d,count(*),count(load_ms),round((percentile_cont(.5) within group(order by load_ms))::numeric),
   count(*) filter(where battled),count(*) filter(where placed),count(*) filter(where won),count(*) filter(where advanced and won),
   case when current_date>d+1 then round(100*avg(r1::int),2) end,
   case when current_date>d+3 then round(100*avg(r3::int),2) end,
   case when current_date>d+7 then round(100*avg(r7::int),2) end
 from history group by d order by d desc
$$;
revoke all on function public.guardian_retention(date) from public,anon,authenticated;
grant execute on function public.guardian_retention(date) to service_role;
commit;
