-- Lovable Cloud rollout after flower_sync. Only privileged, verified Telegram calls.
begin;
create table public.guardian_journeys (
 owner uuid primary key references public.profiles(user_id) on delete cascade,
 won_at timestamptz not null,
 claimed int[] not null default '{}',
 trained integer check(trained in (-1,0,5)),
 hatched boolean not null default false,
 reminders boolean not null default false,
 language text not null default 'en',
 last_notice timestamptz, seed_notified boolean not null default false,
 trip_notified timestamptz
);
alter table public.guardian_journeys enable row level security;
revoke all on public.guardian_journeys from public,anon,authenticated,service_role;

create function public.guardian_journey(u uuid, op text, day_no int, lang text, chosen int default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 j guardian_journeys; won timestamptz; stamp timestamptz:=now();
 done boolean[]; unlocked int; bird int;
 starters int[]; ready int[]; pick int; resource_name text; amount_given int;
begin
 if not exists(select from profiles where user_id=u and starter_journey)
 or not exists(select from auth.users where id=u and raw_app_meta_data->>'telegram_id' ~ '^[1-9][0-9]*$'
   and coalesce(raw_app_meta_data->>'telegram_is_bot','false')='false') then return null; end if;
 select min(created_at) into won from verified_matches where user_id=u and stage=0;
 if won is null then return null; end if;
 insert into guardian_journeys(owner,won_at,hatched) select u,won,coalesce(raw_app_meta_data->>'bloom_scout','false')='true' from auth.users where id=u on conflict do nothing;
 select * into strict j from guardian_journeys where owner=u for update;
 unlocked:=least(7,1+floor(extract(epoch from stamp-j.won_at)/86400)::int);
 bird:=(array[1,2,4])[1+get_byte(uuid_send(u),0)%3];
 -- Free training never touches the wallet, mining ranks or deposit receipts.
 select coalesce(array_agg(p.species order by p.species),'{}'),
   coalesce(array_agg(p.species order by p.species) filter(where not p.locked
     and not exists(select from bloom_runs where player=u and not collected and p.id=any(squad))
     and not exists(select from bloom_explorers where player=u and duel->>'state'='active')),'{}')
 into starters,ready
 from plant_collection p where p.user_id=u and p.origin='Starter' and p.representative
   and p.species in (0,5) and p.genetic_stage=0;
 done:=array[
   true,
   exists(select from plant_collection where user_id=u and genetic_stage>0),
   exists(select from bloom_runs where player=u and collected),
   exists(select from verified_matches where user_id=u and boss) or
     exists(select from bloom_log where player=u and action='raid' and value>0),
   exists(select from bloom_log where player=u and action='attack' and detail ? 'rival'),
   exists(select from bloom_members where player=u and role>0) or
     exists(select from bloom_log where player=u and action in ('create','hunt')),
   j.claimed @> array[1,2,3,4,5,6]
 ];
 if op='claim' then
   if day_no is null or day_no not between 1 and unlocked or not done[day_no] then raise exception 'Locked'; end if;
   if not day_no=any(j.claimed) then
     if day_no=1 then
       if cardinality(starters)>0 then
         if chosen is null or not chosen=any(ready) then raise exception 'Select an available starter'; end if;
         update plant_collection set genetic_stage=1 where user_id=u and origin='Starter'
           and representative and not locked and species=chosen and genetic_stage=0;
         if not found then raise exception 'Refresh journey'; end if;
         pick:=chosen; resource_name:='starter_'||chosen; amount_given:=1;
         done[2]:=true;
       else
         -- A returning player may already have evolved both originals.
         if chosen is not null then raise exception 'Refresh journey'; end if;
         pick:=-1; resource_name:='dna_samples'; amount_given:=2;
       end if;
     elsif day_no in (2,6) then resource_name:='dna_samples'; amount_given:=2;
     elsif day_no=3 then
       insert into flower_mines(owner,species,rank,fragments,settled)
       values(u,0,-1,1,floor(extract(epoch from stamp))::bigint)
       on conflict(owner,species) do update set fragments=flower_mines.fragments+1;
       resource_name:='ember_fragment'; amount_given:=1;
     elsif day_no=4 then resource_name:='bioenergy'; amount_given:=20;
     end if;
     if resource_name='dna_samples' then
       update profiles set dna_samples=dna_samples+amount_given,updated_at=stamp where user_id=u;
     elsif resource_name='bioenergy' then
       update profiles set bioenergia=bioenergia+amount_given,updated_at=stamp where user_id=u;
     end if;
     if amount_given is not null then
       insert into economy_ledger(user_id,operation,resource,amount,reference)
         values(u,'guardian_journey',resource_name,amount_given,'day-'||day_no);
     end if;
     -- Days 5 and 7 are permanent cosmetics, never plants in the paid inventory.
     update guardian_journeys set trained=coalesce(pick,trained),claimed=array_append(claimed,day_no) where owner=u returning * into j;
     done[7]:=j.claimed @> array[1,2,3,4,5,6];
   end if;
 elsif op='hatch' then
   if stamp<j.won_at+interval '4 hours' then raise exception 'Growing'; end if;
   update guardian_journeys set hatched=true where owner=u returning * into j;
 elsif op in ('enable','disable') then
   update guardian_journeys set reminders=op='enable',language=left(coalesce(lang,'en'),8)
   where owner=u returning * into j;
 elsif op is distinct from 'read' then raise exception 'Unknown operation';
 end if;
 return jsonb_build_object('now',floor(extract(epoch from stamp)*1000),
  'won',floor(extract(epoch from j.won_at)*1000),'unlocked',unlocked,'done',done,
  'trained',j.trained,'choices',ready,'substitute',coalesce(j.trained=-1,cardinality(starters)=0),
  'claimed',j.claimed,'reminders',j.reminders,'scout',case when j.hatched then bird end);
end $$;
revoke all on function public.guardian_journey(uuid,text,int,text,int) from public,anon,authenticated;
grant execute on function public.guardian_journey(uuid,text,int,text,int) to service_role;

-- Reserve at most one real, still-pending event per player per 24h, skip competing jobs.
-- At-most-once delivery even if the bot times out after accepting the notification.
create function public.guardian_notice() returns table(chat text,lang text,kind text)
language sql security definer set search_path=public,pg_temp as $$
 with due as (
   select j.owner, a.raw_app_meta_data->>'telegram_id' as chat_id,
     not j.hatched and not j.seed_notified and j.won_at+interval '4 hours'<=now() as seed,
     (select max(r.due) from bloom_runs r where r.player=j.owner and not r.collected
       and r.due<=now() and r.due>coalesce(j.trip_notified,'-infinity'::timestamptz)) as trip
   from guardian_journeys j join auth.users a on a.id=j.owner
   where j.reminders and (j.last_notice is null or j.last_notice<=now()-interval '24 hours')
     and a.raw_app_meta_data->>'telegram_id' ~ '^[1-9][0-9]*$'
     and coalesce(a.raw_app_meta_data->>'telegram_is_bot','false')='false'
     and not exists(select from bloom_sessions s where s.player=j.owner and s.touched>now()-interval '5 min')
 ), ready as (
   select d.* from due d join guardian_journeys j on j.owner=d.owner
   where j.reminders and (d.seed or d.trip is not null)
   order by j.last_notice nulls first,j.won_at limit 10 for update of j skip locked
 )
 update guardian_journeys j set last_notice=now(),seed_notified=j.seed_notified or r.seed,
   trip_notified=case when r.seed then j.trip_notified else r.trip end
 from ready r where j.owner=r.owner and j.reminders and (j.last_notice is null or j.last_notice<=now()-interval '24 hours')
 returning r.chat_id,j.language,case when r.seed then 'seed' else 'trip' end
$$;
revoke all on function public.guardian_notice() from public,anon,authenticated;
grant execute on function public.guardian_notice() to service_role;
commit;
