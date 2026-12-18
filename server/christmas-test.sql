-- Isolated TESTNET only. Permanent collection derived from immutable receipts,
-- even after the season closes. No second payment or inventory write on reload.
create or replace function public.christmas_collection(u uuid)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 with season as (
   select timestamptz '2026-12-01 00:00:00+00' as opens,
          timestamptz '2027-01-01 00:00:00+00' as closes
 ), total as (
   select coalesce(sum(o.units),0) as nano
   from money_events e join money_orders o on e.ref=o.id and e.owner=o.owner and e.hash=o.hash
   cross join season s
   where e.owner=u and e.kind='deposit' and o.kind='deposit' and o.status='confirmed'
     and o.master is null and o.gram_unit>0 and o.units>0
     and e.created_at>=s.opens and e.created_at<s.closes
 )
 select jsonb_build_object('nano',nano::text,'phase',case when now()<opens then 'preview'
 when now()>=closes then 'closed' else 'live' end,
 'flowers',(select jsonb_agg(goal order by goal) from unnest(array[5,10,15,20,25]) goal where nano>=goal::bigint*1000000000))
 from total cross join season
$$;
revoke all on function public.christmas_collection(uuid) from public,anon,authenticated;
grant execute on function public.christmas_collection(uuid) to service_role;
