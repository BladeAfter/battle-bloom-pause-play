-- Apply after starters.sql and mutants.sql. All times are UTC.
-- Applied as a Lovable Cloud migration, which supplies the transaction.
create table if not exists bloom_explorers(
 player uuid primary key references profiles(user_id) on delete cascade,
 tag uuid unique default gen_random_uuid(), xp int not null default 0, peak int not null default 0,
 buffs int[] not null default '{}', garden jsonb not null default '{}', harvested timestamptz default now(),
 habitat int not null default 0, incubator int not null default 0,
 defense int[] default '{}', rating int default 1000, season int default -1,
 joined date default current_date, seen timestamptz default now(), notify boolean default false
);
create table if not exists bloom_runs(
 ticket uuid primary key, player uuid references bloom_explorers on delete cascade,
 zone int, squad uuid[], chance int, success boolean, due timestamptz, collected boolean default false
);
create index if not exists expedition_owner on bloom_runs(player) where not collected;
create table if not exists bloom_log(
 ticket uuid primary key, player uuid references bloom_explorers on delete cascade,
 action text, moment timestamptz default now(), value int default 0, gain int default 0, detail jsonb default '{}'
);
create index if not exists exploration_activity on bloom_log(player, moment desc);
create index if not exists exploration_mode on bloom_log(action,moment desc);
create table if not exists bloom_rules(id boolean primary key check(id), settings jsonb not null);
insert into bloom_rules values(true,'{"minutes":[30,120,240,480,720],"stages":[0,3,7,12,20],"power":[75,140,230,320,430],"bonus":[[0,9,11],[1,20],[2,12],[5,17],[7,19]],"xp":[3,7,12,20,28],"floors":100,"attempts":3,"hp":50000,"members":30,"days":30,"cap":24,"slots":[10,30],"floorXP":3,"daily":4,"weekly":16}') on conflict do nothing;
update bloom_rules set settings=jsonb_set(settings,'{rankingSince}',to_jsonb(now())) where not settings ? 'rankingSince';
create table if not exists bloom_titans(day date primary key,hp int,maximum int);
alter table bloom_titans enable row level security;
revoke all on bloom_titans from public,anon,authenticated,service_role;
 create table if not exists bloom_clans(
 clan uuid primary key, title text unique, description text, emblem int, research int default 0);
create table if not exists bloom_members(
 player uuid primary key references bloom_explorers on delete cascade, clan uuid references bloom_clans, role int, points int default 0);
create index if not exists clan_players on bloom_members(clan);
create table if not exists bloom_seasons(player uuid references bloom_explorers,season int,division int,primary key(player,season));

 -- One ongoing campaign patrol per player. Preserve the start time across sessions.
alter table bloom_explorers add column if not exists patrol_start timestamptz;
alter table bloom_explorers add column if not exists patrol_stage int;
update bloom_rules set settings='{"patrolHours":6,"patrolLimit":28,"patrolXP":2,"patrolEnergy":3,"patrolStep":10,"patrolMaxBonus":5}'::jsonb || settings;
create index if not exists patrol_progress on verified_matches(user_id,stage desc);
 alter table bloom_explorers add column if not exists duel jsonb;
 -- tables
do $$ declare rel text; begin
 foreach rel in array array['bloom_explorers','bloom_runs','bloom_log','bloom_rules','bloom_members','bloom_clans','bloom_seasons'] loop
 execute format('alter table %I enable row level security',rel);
 execute format('revoke all on %I from public,anon,authenticated,service_role',rel);
 end loop;
end $$;
create or replace function bloom_protect() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if exists(select from bloom_runs where player=old.user_id and not collected and old.id=any(squad)) then raise exception 'Away';end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $$;
drop trigger if exists bloom_away on plant_collection;
create trigger bloom_away before delete or update of user_id,species on plant_collection for each row execute function bloom_protect();
-- A round consumes an immutable server snapshot and one skill slot, never client damage.
create or replace function bloom_combat_round(b jsonb, choice int, remaining int, capacity int)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 fighters jsonb:=b->'fighters'; f jsonb; round_no int:=(b->>'round')::int;
 epoch int:=least(2,(capacity-remaining)*3/capacity);
 attack int:=(round_no+epoch)%3;
 living int:=0; total_power int:=0; spent int:=0; share int; hits int:=0;
 i int; s int; hp int; maximum int; hurt int; healed int; cool int; dmg int; toxin int;
 cap int:=(b->>'budget')::int; quota int; direct int; tick int; ticks int:=0;
 burn_source int:=(b->>'burnSource')::int; poison_source int:=(b->>'poisonSource')::int;
 burn int:=0; poison int:=0; crit boolean; special boolean;
 blocked boolean:=false; clean boolean:=false; regen boolean:=false;
 frost int:=greatest(0,(b->>'frost')::int-1);
 flame int:=greatest(0,(b->>'flame')::int-1);
 venom int:=greatest(0,(b->>'venom')::int-1);
begin
 if b->>'state'<>'active' or round_no>=6 or remaining<=0 or choice not between 0 and jsonb_array_length(fighters) then raise exception 'Raid round';end if;
 for i in 0..jsonb_array_length(fighters)-1 loop
  f:=fighters->i;
  if i+1=choice and ((f->>'hp')::int<=0 or (f->>'cool')::int>0) then raise exception 'Unavailable';end if;
  if (f->>'hp')::int>0 then total_power:=total_power+(f->>'power')::int;end if;
 end loop;
 if choice>0 then
  s:=(fighters->(choice-1)->>'s')::int;
  blocked:=s in (3,10,16);
  clean:=s in (5,13,14,17,22);
  regen:=s in (5,14,17);
  if s in (1,8,19,20,23) then frost:=2;end if;
  if s in (0,9,11) then flame:=3;end if;
  if s in (4,15,18,21) then venom:=3;end if;
 end if;
 -- Preserve the original global damage ceiling and the 2/3 unassisted baseline.
 quota:=cap*(round_no+1)/6-cap*round_no/6;
 if choice=0 and flame=0 and venom=0 then quota:=quota*2/3;end if;
 quota:=least(remaining,quota);
 -- Existing effects take their damage out of the same ceiling, including on a lethal tick.
 if (b->>'flame')::int>1 and burn_source is not null then burn:=quota/6;end if;
 if (b->>'venom')::int>1 and poison_source is not null then poison:=quota/6;end if;
 direct:=quota-burn-poison;
 for i in 0..jsonb_array_length(fighters)-1 loop
  f:=fighters->i;hp:=(f->>'hp')::int;maximum:=(f->>'max')::int;
  s:=(f->>'s')::int;special:=i+1=choice;
  cool:=case when special then 2 else greatest(0,(f->>'cool')::int-1) end;
  toxin:=case when clean then 0 else (f->>'toxin')::int end;
  dmg:=0;hurt:=0;healed:=0;crit:=false;
  if hp>0 then
   -- A critical special takes a larger share of the team's fixed round budget.
   crit:=special and (round_no+epoch+i)%3=2;
   share:=(f->>'power')::int;
   if special then share:=share+total_power/(case when crit then 2 else 4 end);end if;
   spent:=spent+share;
   dmg:=direct*spent/(total_power+case when choice=0 then 0 when (round_no+epoch+choice-1)%3=2 then total_power/2 else total_power/4 end)-hits;
   hits:=hits+dmg;
   if remaining>quota then
    hurt:=case attack when 0 then 23 when 1 then case when i=round_no%jsonb_array_length(fighters) then 31 else 12 end else 10 end+epoch*5;
    if toxin>0 then hurt:=hurt+6;end if;
    if frost>0 then hurt:=hurt*3/5;end if;
    if blocked or s in (3,10,16) then hurt:=hurt/2;end if;
    toxin:=case when attack=2 and not clean then 2 else greatest(0,toxin-1) end;
    healed:=least(maximum-hp,case when regen then 22 when s=3 then 10 else 0 end);
    hurt:=least(hp+healed,hurt);
   end if;
   hp:=hp+healed-hurt;
   if hp>0 then living:=living+1;end if;
  end if;
  tick:=case when i=burn_source then burn else 0 end+case when i=poison_source then poison else 0 end;
  ticks:=ticks+tick;
  fighters:=jsonb_set(fighters,array[i::text],f||jsonb_build_object(
   'hp',hp,'cool',cool,'toxin',toxin,'special',special,'critical',crit,
   'heal',healed,'hurt',hurt,'hit',dmg,'dot',tick,'total',(f->>'total')::int+dmg+tick,
   'skills',(f->>'skills')::int+special::int,'crits',(f->>'crits')::int+case when crit then dmg else 0 end));
 end loop;
 hits:=hits+ticks;
 if choice>0 then
  s:=(fighters->(choice-1)->>'s')::int;
  if s in (0,9,11) then burn_source:=choice-1;end if;
  if s in (4,15,18,21) then poison_source:=choice-1;end if;
 end if;
 return b||jsonb_build_object('burnSource',burn_source,'poisonSource',poison_source,'round',round_no+1,'fighters',fighters,'phase',epoch+1,
   'attack',attack,'blocked',blocked,'clean',clean,'frost',frost,'flame',flame,'venom',venom,
   'hit',hits,'damage',(b->>'damage')::int+hits,'kill',remaining=hits,
   'state',case when remaining=hits or round_no=5 or living=0 then 'done' else 'active' end);
end $$;
revoke all on function bloom_combat_round(jsonb,int,int,int) from public,anon,authenticated;
create or replace function bloom_explore(u uuid,op text,req uuid,v jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp set timezone='UTC' as $$
declare
 me bloom_explorers; cfg jsonb; stage int; party uuid[]; species_list int[]; strength int; affinity int;
 target int:=coalesce((v->>'n')::int,0); enemy int; chance int; reward int:=0; outcome int:=0;
 trip bloom_runs; result jsonb:='{}'; extra jsonb:='{}'; slots int; week_start date:=date_trunc('week',now())::date;
 today int:=current_date-date '2026-01-01'; points int; day_count int; week_count int;
  titan bloom_titans; hits int; mine int; daily boolean; weekly boolean; production int; visitor bloom_explorers;

  member bloom_members; guild bloom_clans; rival bloom_explorers; season_no int; division_no int; opponent uuid;

 cleared int; cycles int; cycle_seconds int; cycle_limit int; patrol_bonus int; energy int;
 fight jsonb; turn_no int; move_no int; dealt int; taken int; ally int; foe int; healing int;
 battle jsonb; battle_ticket uuid; squad_data jsonb; raid_rank bigint;
 visits int; last_visit date;
 visit_coins int[]:=array[10,10,10,10,10,20,30];
 visit_dna int[]:=array[0,0,0,0,0,0,1];
begin
 select highest_stage into strict stage from profiles where user_id=u for update;
 select settings into strict cfg from bloom_rules;
 insert into bloom_explorers(player) values(u) on conflict do nothing;
 select * into strict me from bloom_explorers where player=u for update;
 slots:=1+(me.peak >= (cfg->'slots'->>0)::int)::int+(me.peak >= (cfg->'slots'->>1)::int)::int;
 select array(select x::uuid from jsonb_array_elements_text(v->'team') x) into party;
 if exists(select from bloom_log where ticket=req and player=u and action=case when op='tower' then 'tower_start' else op end) then op:='read';end if;
 if op not in ('read','visit') and (select count(*) from bloom_log where player=u and moment>now()-interval '1 minute')>=60 then raise exception 'Rate';end if;
 if op in ('send','tower','raid_begin','defend','attack','hunt','plant') then
  perform 1 from plant_collection where user_id=u and id=any(party) for update;
  select array_agg(species order by array_position(party,id)),sum(80+rarity*12+genetic_stage*10+bioimplant*4)
  into species_list,strength from plant_collection where user_id=u and id=any(party);
  if cardinality(party) not between 1 and 6 or cardinality(party) is distinct from cardinality(species_list)
   or cardinality(party)<>(select count(distinct x) from unnest(species_list)x)
   or exists(select from bloom_runs where player=u and not collected and party && squad) then raise exception 'Team';end if;
 end if;
 insert into bloom_titans values(current_date,(cfg->>'hp')::int,(cfg->>'hp')::int) on conflict do nothing;
 select * into titan from bloom_titans where day=current_date;
 select ticket,detail into battle_ticket,battle from bloom_log where player=u and action='raid_begin' and moment>=current_date order by moment desc limit 1;
 if op='send' and battle->>'state'='active' and exists(select from jsonb_array_elements(battle->'fighters') f where (f->>'id')::uuid=any(party)) and titan.hp>0 then raise exception 'Fighting';end if;
 select count(*),coalesce(sum(value),0) into hits,mine from bloom_log where player=u and action='raid' and moment>=current_date;
 select count(*) filter(where moment>=current_date and action not in ('daily','weekly')),count(*) filter(where action not in ('daily','weekly')),coalesce(bool_or(action='daily' and moment>=current_date),false),coalesce(bool_or(action='weekly'),false)
 into day_count,week_count,daily,weekly from bloom_log where player=u and moment>=week_start and action in ('collect','tower','raid','harvest','daily','weekly','hunt','attack');
 production:=floor(least((cfg->>'cap')::numeric,extract(epoch from (now()-me.harvested))/3600)*(1+me.incubator)*least(3,(select count(*) from jsonb_each(me.garden))));
 season_no:=today/(cfg->>'days')::int;
 if me.season<>season_no then
  if me.season>=0 and exists(select from bloom_log where action='attack' and player=u and detail->>'season'=me.season::text) then
   insert into bloom_seasons values(u,me.season,least(5,greatest(0,(me.rating-1000)/100))) on conflict do nothing;
  end if;
  update bloom_explorers set season=season_no,rating=1000 where player=u returning * into me;
 end if;
 select * into member from bloom_members where player=u;
 if member.clan is not null and op in ('leave','approve','promote','reject','kick','succession','dissolve','hunt') then
  select * into strict guild from bloom_clans where clan=member.clan for update;
  select * into strict member from bloom_members where player=u and clan=guild.clan;
 end if;
 select coalesce(max(vm.stage)+1,0) into cleared from verified_matches vm where vm.user_id=u and vm.stage>=0 and vm.stage<(select highest_stage from profiles where user_id=u);
 cycle_seconds:=(cfg->>'patrolHours')::int*3600;
 cycle_limit:=(cfg->>'patrolLimit')::int;
 if cycle_seconds<=0 or cycle_limit<=0 then raise exception 'Patrol config';end if;
 cycles:=case when me.patrol_start is null then 0 else
  least(cycle_limit,greatest(0,floor(extract(epoch from now()-me.patrol_start)/cycle_seconds)))::int end;
 patrol_bonus:=least((cfg->>'patrolMaxBonus')::int,coalesce(me.patrol_stage,cleared)/(cfg->>'patrolStep')::int);
 if op='send' and me.duel->>'state'='active' and (me.duel->'team') ?| party::text[] then raise exception 'Fighting';end if;
 -- The player row is locked above. Only server time and completed claims count.
 select count(*),max(moment)::date into visits,last_visit from bloom_log where player=u and action='checkin';
 if op='checkin' then
  if last_visit>=current_date then
   op:='read';
  else
   outcome:=1+visits%7;
   reward:=case when outcome=7 then 2 else 1 end;
   update profiles set biomoedas=biomoedas+visit_coins[outcome],
    dna_samples=dna_samples+visit_dna[outcome], updated_at=now() where user_id=u;
   insert into economy_ledger(user_id,operation,resource,amount,reference)
    select u,'checkin',resource,amount,current_date::text from
     (values ('biomoedas',visit_coins[outcome]),('dna_samples',visit_dna[outcome])) as credits(resource,amount)
    where amount>0;
   result:=jsonb_build_object('coins',visit_coins[outcome],'dna',visit_dna[outcome]);
   visits:=visits+1;
   last_visit:=current_date;
  end if;
 elsif op='patrol' then
  if me.patrol_start is not null or cleared<1 then raise exception 'Patrol unavailable';end if;
  update bloom_explorers set patrol_start=now(),patrol_stage=cleared where player=u;
 elsif op='return_afk' then
  if cycles<1 then raise exception 'Not ready';end if;
  reward:=cycles*((cfg->>'patrolXP')::int+patrol_bonus);
  energy:=cycles*(cfg->>'patrolEnergy')::int;
  outcome:=cycles;
  result:=jsonb_build_object('stage',me.patrol_stage,'energy',energy);
  update profiles set bioenergia=bioenergia+energy where user_id=u;
  insert into economy_ledger(user_id,operation,resource,amount,reference) values(u,'patrol','bioenergy',energy,req::text);
  update bloom_explorers set patrol_start=least(now(),case when cycles=cycle_limit then now()
   else patrol_start+make_interval(secs=>cycles*cycle_seconds) end),patrol_stage=greatest(patrol_stage,cleared) where player=u;
  cycles:=0;
 elsif op='send' then
  if target not between 0 and 4 or stage<(cfg->'stages'->>target)::int or strength<(cfg->'power'->>target)::int
   or (select count(*) from bloom_runs where player=u and not collected)>=slots then raise exception 'Locked';end if;
  select count(*) into affinity from unnest(species_list) x where cfg->'bonus'->target @> to_jsonb(array[x]);
  chance:=least(100,65+(strength-(cfg->'power'->>target)::int)/4+affinity*10);
  insert into bloom_runs values(req,u,target,party,chance,random()*100<chance,now()+make_interval(mins=>(cfg->'minutes'->>target)::int),false);
 elsif op='collect' then
  update bloom_runs set collected=true where ticket=(v->>'id')::uuid and player=u and not collected and due<=now() returning * into trip;
  if not found then raise exception 'Not ready';end if;
  outcome:=trip.success::int;
  reward:=case when trip.success then (cfg->'xp'->>trip.zone)::int else 1 end;
 elsif op='mutate' then
  if me.peak/5<=cardinality(me.buffs) or target not between 0 and 3 then raise exception 'Mutation';end if;
  update bloom_explorers set buffs=array_append(buffs,target) where player=u;
 elsif op='tower' then
  if target not between 1 and least(me.peak+1,(cfg->>'floors')::int) or cardinality(me.buffs)<(target-1)/5 then raise exception 'Floor';end if;
  if me.duel is not null then raise exception 'Finish previous encounter';end if;
  enemy:=110+target*5+case when target=100 then 100 when target%25=0 then 75 when target%10=0 then 45 else 0 end;
  points:=strength+least(100,me.xp/10)+(select coalesce(sum(case when x=target%4 then 17 else 6 end),0) from unnest(me.buffs)x);
  fight:=jsonb_build_object('id',req,'floor',target,'team',party,'power',points,'enemy',enemy,'hp',points,'foe',enemy,
    'turn',0,'threat',target%4,'state','active','charge',0);
  update bloom_explorers set duel=fight where player=u;
 elsif op='retreat' then
  if me.duel is null or (me.duel->>'id') is distinct from v->>'id' then raise exception 'Encounter';end if;
  update bloom_explorers set duel=null where player=u;
 elsif op='strike' then
  fight:=me.duel;
  turn_no:=(fight->>'turn')::int;
  move_no:=(v->>'stance')::int;
  if fight is null or fight->>'state'<>'active' or (fight->>'id') is distinct from v->>'id' or target<>turn_no or move_no is null or move_no not between 0 and 3 then raise exception 'Stale turn';end if;
  points:=(fight->>'power')::int;enemy:=(fight->>'enemy')::int;
  ally:=(fight->>'hp')::int;foe:=(fight->>'foe')::int;
  dealt:=greatest(1,points/(case move_no when 1 then 4 when 2 then 5 else 7 end));
  taken:=greatest(1,enemy/5);
  if move_no=0 then taken:=taken/2;end if;
  if move_no=(fight->>'threat')::int then dealt:=dealt+points/12;taken:=taken/2;end if;
  if (fight->>'charge')::int=3 then dealt:=dealt+points/4;end if;
  healing:=case when move_no=3 then least(points-ally,points/10) else 0 end;
  dealt:=least(foe,dealt);foe:=foe-dealt;
  taken:=case when foe=0 then 0 else least(ally+healing,taken) end;
  ally:=ally+healing-taken;
  fight:=fight||jsonb_build_object('hp',ally,'foe',foe,'turn',turn_no+1,'move',move_no,
    'dealt',dealt,'taken',taken,'heal',healing,'charge',(turn_no+1)%4,'threat',floor(random()*4)::int);
  if foe=0 or ally=0 or turn_no>=11 then
    target:=(fight->>'floor')::int;
    if foe=0 then
     outcome:=target;
     if target>me.peak then
      reward:=(cfg->>'floorXP')::int;
      update bloom_explorers set peak=target,xp=xp+reward where player=u;
     end if;
    end if;
    fight:=fight||jsonb_build_object('state',case when foe=0 then 'won' else 'lost' end,'xp',reward);
    insert into bloom_log(ticket,player,action,value,gain,detail) values(gen_random_uuid(),u,'tower',outcome,reward,
       jsonb_build_object('floor',target,'power',points,'enemy',enemy));
    reward:=0;outcome:=0;
  end if;
  update bloom_explorers set duel=fight where player=u;
  elsif op='plant' then
  if target>=4+me.incubator or target<0 or cardinality(party)<>1 then raise exception 'Slot';end if;
  update bloom_explorers set garden=coalesce((select jsonb_object_agg(key,value) from jsonb_each(garden) where value<>to_jsonb(species_list[1])),'{}')||jsonb_build_object(target,species_list[1]),harvested=now() where player=u;
  reward:=production;
 elsif op='harvest' then
  if production<1 then raise exception 'Growing';end if;
  reward:=production;
  update bloom_explorers set harvested=now() where player=u;
 elsif op='build' then
  if target<>me.incubator+1 or target>5 or me.xp<target*20 then raise exception 'Level';end if;
  update bloom_explorers set incubator=target,harvested=now() where player=u;reward:=production;
 elsif op='biome' then
  if target>least(4,me.incubator) then raise exception 'Biome';end if;
  update bloom_explorers set habitat=target where player=u;
 elsif op='visit' then
  select * into strict visitor from bloom_explorers where tag=(v->>'id')::uuid;
  extra:=jsonb_build_object('visit',jsonb_build_object('garden',visitor.garden,'biome',visitor.habitat,'level',visitor.incubator));
  op:='read';
 elsif op='raid_begin' then
  select * into titan from bloom_titans where day=current_date for update;
  if hits>=(cfg->>'attempts')::int or titan.hp<=0 or target<>today%3 or battle->>'state'='active' then raise exception 'Raid';end if;
  points:=strength+case when (array[1,0,2])[target+1]=any(species_list) then 70 else 0 end
    -case when (array[0,4,3])[target+1]=any(species_list) then 30 else 0 end;
  select jsonb_agg(jsonb_build_object('id',id,'s',species,'r',rarity,'form',hybrid_form,'power',p,
      'hp',round(life),'max',round(life),'cool',0,'toxin',0,'total',0,'skills',0,'crits',0,'hit',0,'heal',0,'hurt',0)
      order by array_position(party,id)) into squad_data
  from (select *,80+rarity*12+genetic_stage*10+bioimplant*4 p,
    (array[105,90,130,500,120,85,180,75,95,140,310,230,90,100,110,110,990,100,110,95,110,125,125,105])[species+1]
       *(1+genetic_stage*0.18+bioimplant*0.04)*case when species in (3,10,16) then (array[1,1.1,1.2,1.35,1.5,1.75,2])[rarity+1] else 1 end life from plant_collection where user_id=u and id=any(party)) pset;
  battle:=jsonb_build_object('id',gen_random_uuid(),'fighters',squad_data,'index',target,'round',0,'damage',0,'xp',0,
    'state','active','budget',points,'flame',0,'venom',0,'frost',0,'phase',1+least(2,(titan.maximum-titan.hp)*3/titan.maximum));
  result:=battle;
 elsif op='raid_turn' then
  if battle is null or battle->>'state'<>'active' or (battle->>'id') is distinct from v->>'id' or target<>(battle->>'round')::int then raise exception 'Stale raid';end if;
  select * into titan from bloom_titans where day=current_date for update;
  if titan.hp>0 then
   if target=0 and hits>=(cfg->>'attempts')::int then raise exception 'Attempts';end if;
   battle:=bloom_combat_round(battle,coalesce((v->>'slot')::int,0),titan.hp,titan.maximum);
   dealt:=(battle->>'hit')::int;
   update bloom_titans set hp=hp-dealt where day=current_date returning * into titan;
   mine:=mine+dealt;
   points:=(battle->>'damage')::int;
   reward:=2+least(3,points/150)-(battle->>'xp')::int;
   battle:=battle||jsonb_build_object('xp',2+least(3,points/150));
   if target=0 then
    hits:=hits+1;
    insert into bloom_log(ticket,player,action,value,gain) values((battle->>'id')::uuid,u,'raid',points,reward);
   else
    update bloom_log set value=points,gain=gain+reward where ticket=(battle->>'id')::uuid and player=u and action='raid';
    if not found then raise exception 'Missing raid';end if;
   end if;
  else
   battle:=battle||'{"state":"done","kill":false,"hit":0}'::jsonb;
  end if;
  update bloom_log set detail=battle where ticket=battle_ticket;
 elsif op='shared' then
  if mine=0 or titan.hp>0 or exists(select from bloom_log where player=u and moment>=current_date and action='shared') then raise exception 'Goal';end if;
  reward:=10;
 elsif op='daily' and not daily and day_count>=2 then reward:=(cfg->>'daily')::int;daily:=true;
 elsif op='weekly' and not weekly and week_count>=10 then reward:=(cfg->>'weekly')::int;weekly:=true;

  elsif op='defend' then
  update bloom_explorers set defense=species_list where player=u;
 elsif op='attack' then
  if cardinality(me.defense)=0 or exists(select from bloom_log where player=u and action='attack' and moment>now()-interval '30 seconds') then raise exception 'Cooldown';end if;
  select x.* into rival from bloom_explorers x join profiles p on x.player=p.user_id
   where x.player<>u and x.season=season_no and cardinality(x.defense)=cardinality(party)
    and abs(x.rating-me.rating)<=200 and not has_role(x.player,'admin') and lower(trim(p.nickname))<>'henrynftnews'
    and not exists(select from bloom_log l where l.player=u and l.action='attack' and l.detail->>'rival'=x.tag::text and l.moment>=current_date)
    and not exists(select from bloom_members m where m.player=x.player and m.clan=member.clan)
    and not exists(select from bloom_runs r where r.player=x.player and not r.collected and r.squad && array(select id from plant_collection where user_id=x.player and species=any(x.defense)))
    and (select count(*)=cardinality(x.defense) and abs(sum(80+rarity*12+genetic_stage*10+bioimplant*4)-strength)<=strength*.25 from plant_collection where user_id=x.player and representative and species=any(x.defense))
   order by abs(x.rating-me.rating),random() limit 1 for update of x skip locked;
  if not found then return bloom_explore(u,'read',req,v)||jsonb_build_object('noOpponent',true);end if;
  select sum(80+rarity*12+genetic_stage*10+bioimplant*4) into enemy from plant_collection where user_id=rival.player and representative and species=any(rival.defense);
  points:=strength+case when (v->>'stance')::int=rival.defense[1]%4 then 30 else 0 end;
  outcome:=case when points>=enemy then 15 else -10 end;
  update bloom_explorers set rating=greatest(900,rating+outcome) where player=u;
  result:=jsonb_build_object('enemy',enemy,'power',points,'rival',rival.tag,'opponents',rival.defense,'attackers',species_list,'season',season_no);
  insert into bloom_log(ticket,player,action,value,detail) values(gen_random_uuid(),rival.player,'defense',-outcome,result-'rival');
 elsif op='create' and member.player is null and length(trim(v->>'name')) between 3 and 24 then
  insert into bloom_clans(clan,title,description,emblem) values(req,v->>'name',v->>'description',target%4);
  insert into bloom_members(player,clan,role) values(u,req,3);
 elsif op='apply' and member.player is null then
  insert into bloom_members(player,clan,role) values(u,(v->>'id')::uuid,0);
 elsif op='leave' and member.role<3 then
  delete from bloom_members where player=u;
 elsif op='dissolve' and member.role=3 then
  if exists(select from bloom_members where clan=member.clan and role>0 and player<>u) then raise exception 'Choose successor';end if;
  delete from bloom_members where clan=member.clan;
  delete from bloom_clans where clan=member.clan;
 elsif op in ('kick','reject','succession') and member.role>=2 then
  select player into strict opponent from bloom_explorers where tag=(v->>'id')::uuid and player<>u;
  if op='succession' and member.role=3 then
   update bloom_members set role=3 where player=opponent and clan=member.clan and role in (1,2);
   if not found then raise exception 'Successor';end if;
   delete from bloom_members where player=u;
  elsif op='reject' then
   delete from bloom_members where player=opponent and clan=member.clan and role=0;
  elsif op='kick' then
   delete from bloom_members where player=opponent and clan=member.clan and role between 1 and member.role-1;
  else raise exception 'Role';end if;
  if not found then raise exception 'Member';end if;
  result:=jsonb_build_object('clan',member.clan,'target',v->>'id');
 elsif op in ('approve','promote') and member.role>=2 then
  select * into strict guild from bloom_clans where clan=member.clan for update;
  select player into strict opponent from bloom_explorers where tag=(v->>'id')::uuid;
  if op='approve' and (select count(*) from bloom_members where clan=guild.clan and role>0)<(cfg->>'members')::int then
   update bloom_members set role=1 where player=opponent and clan=guild.clan and role=0;
  elsif op='promote' and member.role=3 then
   update bloom_members set role=2 where player=opponent and clan=guild.clan and role=1;
  else raise exception 'Full';end if;
  if not found then raise exception 'Request';end if;
 elsif op='hunt' and member.role>0 then
  select * into strict guild from bloom_clans where clan=member.clan for update;
  if exists(select from bloom_log where player=u and action='hunt' and moment>=current_date) then raise exception 'Daily';end if;
  outcome:=strength+guild.research/1000;
  result:=jsonb_build_object('clan',member.clan);
  update bloom_members set points=bloom_members.points+outcome where player=u;
  update bloom_clans set research=research+outcome where clan=member.clan;
  reward:=3;

 -- actions
 elsif op<>'read' then raise exception 'Unknown action';
 end if;
 if op<>'read' then
  insert into bloom_log(ticket,player,action,value,gain,detail) values(req,u,case when op='tower' then 'tower_start' else op end,outcome,case when op='raid_turn' then 0 else reward end,result);
 end if;
 update bloom_explorers set xp=xp+reward,seen=now() where player=u returning * into me;
 slots:=1+(me.peak >= (cfg->'slots'->>0)::int)::int+(me.peak >= (cfg->'slots'->>1)::int)::int;
  if titan.hp=0 and battle->>'state'='active' then battle:=battle||'{"state":"done","kill":false}'::jsonb;end if;
  if exists(select from bloom_log where player=u and action='raid' and moment>=(select (settings->>'rankingSince')::timestamptz from bloom_rules where id)) and exists(select from profiles where user_id=u and telegram_id ~ '^[1-9][0-9]*$') and not has_role(u,'admin') and not exists(select from profiles where user_id=u and lower(trim(nickname))='henrynftnews') then
   select 1+count(*) into raid_rank from (select player from bloom_log join profiles on user_id=player
   where action='raid' and moment>=current_date and telegram_id ~ '^[1-9][0-9]*$' and moment>=(select (settings->>'rankingSince')::timestamptz from bloom_rules where id) and not has_role(player,'admin') and lower(trim(nickname))<>'henrynftnews'
   group by player having sum(value)>(select coalesce(sum(value),0) from bloom_log where player=u and action='raid' and moment>=current_date and moment>=(select (settings->>'rankingSince')::timestamptz from bloom_rules where id))) ranks;
  end if;
  extra:=extra||jsonb_build_object('checkin',jsonb_build_object('coins',visit_coins,'dna',visit_dna,'total',visits,'claimed',coalesce(last_visit=current_date,false)),'garden',me.garden,'level',me.incubator,'biome',me.habitat,
 'production',case when op in ('plant','harvest','build') then 0 else production end,
 'neighbors',coalesce((select jsonb_agg(a) from (select tag,nickname from bloom_explorers join profiles on user_id=player where player<>u and garden<>'{}' order by seen desc limit 10)a),'[]'),
 'raid',jsonb_build_object('battle',battle,'rank',raid_rank,'index',today%3,'hp',titan.hp,'max',titan.maximum,'damage',mine,'hits',hits,'minutes',ceil(extract(epoch from (current_date+1)::timestamptz-now())/60),
 'claimed',exists(select from bloom_log where player=u and moment>=current_date and action='shared'),
 'participants',(select count(distinct player) from bloom_log join profiles on user_id=player where action='raid' and moment>=current_date and moment>=(select (settings->>'rankingSince')::timestamptz from bloom_rules where id) and telegram_id ~ '^[1-9][0-9]*$'),
 'board',coalesce((select jsonb_agg(a) from (select nickname,sum(value) score from bloom_log join profiles on player=user_id where action='raid' and moment>=current_date and telegram_id ~ '^[1-9][0-9]*$' and moment>=(select (settings->>'rankingSince')::timestamptz from bloom_rules where id) and not has_role(player,'admin') and lower(trim(nickname))<>'henrynftnews' group by player,nickname order by score desc limit 20)a),'[]')),
 'daily',daily,'weekly',weekly,'dayCount',day_count,'weekCount',week_count);

  select * into member from bloom_members where player=u;
 division_no:=least(5,greatest(0,(me.rating-1000)/100));
 extra:=extra||jsonb_build_object('rating',me.rating,'defense',me.defense,'season',season_no,'division',division_no,
 'titles',coalesce((select jsonb_agg(division) from bloom_seasons where player=u),'[]'),
 'arena',coalesce((select jsonb_agg(a) from (select nickname,1000+sum(l.value)::int score,least(5,greatest(0,sum(l.value)::int/100)) division from bloom_explorers e join profiles p on p.user_id=e.player join bloom_log l on l.player=e.player where e.season=season_no and cardinality(e.defense)>0 and p.telegram_id ~ '^[1-9][0-9]*$' and l.moment>=(select (settings->>'rankingSince')::timestamptz from bloom_rules where id) and l.action='attack' and l.detail->>'season'=season_no::text and not has_role(e.player,'admin') and lower(trim(p.nickname))<>'henrynftnews' group by e.player,p.nickname order by score desc,e.player limit 100)a),'[]'),
 'role',member.role,'clan',member.clan,
 'clans',coalesce((select jsonb_agg(a) from (select clan,title,description,emblem,research from bloom_clans order by (clan=member.clan) desc,research desc limit 50)a),'[]'),
 'members',coalesce((select jsonb_agg(jsonb_build_object('tag',tag,'nickname',nickname,'role',role,'points',bloom_members.points)) from bloom_members join bloom_explorers using(player) join profiles on player=user_id where clan=member.clan and (role>0 or member.role>=2)),'[]'),
 'hunted',exists(select from bloom_log where player=u and action='hunt' and moment>=current_date),
 'raidSum',coalesce((select sum(value) from bloom_log where action='hunt' and detail->>'clan'=member.clan::text and moment>=week_start),0),
 'mutants',coalesce((select jsonb_agg(genes) from garden_mutants where user_id=u),'[]'),
 'finds',coalesce((select jsonb_agg(jsonb_build_object('s',species,'r',rarity,'at',created_at)) from discovery_history where user_id=u),'[]'),
 'recipes',coalesce((select jsonb_agg(jsonb_build_object('a',a,'b',b,'kind',species)) from hybrid_discoveries where user_id=u),'[]'));

 extra:=extra||jsonb_build_object('patrol',jsonb_build_object(
 'stage',coalesce(me.patrol_stage,cleared),'started',me.patrol_start,'cycles',cycles,'limit',cycle_limit,
 'hours',cycle_seconds/3600,'energy',(cfg->>'patrolEnergy')::int,
 'xp',(cfg->>'patrolXP')::int+least((cfg->>'patrolMaxBonus')::int,coalesce(me.patrol_stage,cleared)/(cfg->>'patrolStep')::int),
 'nextMinutes',greatest(0,ceil(extract(epoch from me.patrol_start+make_interval(secs=>(cycles+1)*cycle_seconds)-now())/60))));
 -- summaries
 return extra||jsonb_build_object('duel',me.duel,'now',now(),'xp',me.xp,'peak',me.peak,'stage',stage,'slots',slots,'rules',cfg,'buffs',me.buffs,
 'plants',coalesce((select jsonb_agg(jsonb_build_object('id',id,'s',species,'r',rarity,'g',genetic_stage,'power',80+rarity*12+genetic_stage*10+bioimplant*4,'origin',origin,'form',hybrid_form,'at',acquired_at) order by species,rarity desc,acquired_at) from plant_collection where user_id=u),'[]'),
 'runs',coalesce((select jsonb_agg(jsonb_build_object('id',ticket,'team',squad,'zone',zone,'due',due,'chance',bloom_runs.chance)) from bloom_runs where player=u and not collected),'[]'),
 'history',coalesce((select jsonb_agg(h) from (select action,moment,value,gain,detail from bloom_log where player=u and action not in ('strike','retreat','tower_start','raid_begin','raid_turn') order by moment desc limit 20)h),'[]'),
 'tower',coalesce((select jsonb_agg(h) from (select nickname,max(value) score from bloom_log join profiles on player=user_id where moment>=week_start and action='tower' and value>0 and telegram_id ~ '^[1-9][0-9]*$' and moment>=(select (settings->>'rankingSince')::timestamptz from bloom_rules where id) and not has_role(player,'admin') and lower(trim(nickname))<>'henrynftnews' group by player,nickname order by score desc limit 20)h),'[]'));
end $$;
revoke all on function bloom_explore(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function bloom_explore(uuid,text,uuid,jsonb) to service_role;
-- Visible game sessions, split after five minutes without a heartbeat or at UTC midnight.
create table if not exists bloom_sessions(
 player uuid references profiles(user_id) on delete cascade,
 started timestamptz not null default now(), touched timestamptz not null default now(),primary key(player,started));
alter table bloom_sessions enable row level security;
revoke all on bloom_sessions from public,anon,authenticated,service_role;
create or replace function bloom_pulse(u uuid) returns boolean language plpgsql security definer
set search_path=public,pg_temp set timezone='UTC' as $$
declare last_session bloom_sessions;
begin
 perform 1 from profiles where user_id=u for update;
 select * into last_session from bloom_sessions where player=u order by started desc limit 1;
 if not found or last_session.touched<now()-interval '5 min' or last_session.started::date<current_date then
  insert into bloom_sessions(player) values(u);
 elsif last_session.touched<=now()-interval '45 seconds' then
  update bloom_sessions set touched=now() where player=u and started=last_session.started;
 end if;
 return true;
end $$;
revoke all on function bloom_pulse(uuid) from public,anon,authenticated;
grant execute on function bloom_pulse(uuid) to service_role;
-- Cohorts start with first observed session. Casual = first day under 15 minutes.
create or replace view bloom_retention as
with days as (select player,(started at time zone 'UTC')::date d,sum(extract(epoch from touched-started)) duration from bloom_sessions group by 1,2),
cohorts as (select distinct on(player) player,d,duration<900 casual from days order by player,d)
select c.d,casual,n,count(*) players,count(a.player) returning_players,avg((a.player is not null)::int) retention
from cohorts c cross join unnest(array[1,7,30]) n left join days a on a.player=c.player and a.d=c.d+n
where c.d+n<(now() at time zone 'UTC')::date group by 1,2,3;
create or replace view bloom_duration as select (started at time zone 'UTC')::date as activity_date,avg(extract(epoch from touched-started)) seconds from bloom_sessions group by 1;
create or replace view bloom_participation as select (moment at time zone 'UTC')::date as activity_date,action,count(distinct player) players,sum(gain) xp from bloom_log group by 1,2;
alter view bloom_retention set (security_invoker=on);
alter view bloom_duration set (security_invoker=on);
alter view bloom_participation set (security_invoker=on);
revoke all on bloom_retention,bloom_duration,bloom_participation from public,anon,authenticated;
grant select on bloom_retention,bloom_duration,bloom_participation to service_role;
-- The reports run with the reader's rights, so the trusted server reads their sources directly.
grant select on bloom_sessions,bloom_log to service_role;
