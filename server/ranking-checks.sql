-- Regression checks execute against real RPCs. The inner exception rolls back
-- every fixture, reward, profile edit and session setting before this block ends.
do $$
declare u uuid; w jsonb; first_state jsonb; coins int; dna int; since_at timestamptz; n int;
begin
 select user_id into strict u from profiles where not has_role(user_id,'admin') order by user_id limit 1;
 select (settings->>'rankingSince')::timestamptz into strict since_at from bloom_rules where id;
 begin
  perform set_config('request.jwt.claim.sub',u::text,true);
  select count(*) into n from get_genetic_leaderboard();
  if n<>0 then raise exception 'Campaign ranking was not empty';end if;
  w:=bloom_explore(u,'read',gen_random_uuid(),'{}');
  if jsonb_array_length(w->'tower')<>0 or jsonb_array_length(w->'arena')<>0 or jsonb_array_length(w->'raid'->'board')<>0 then raise exception 'Exploration rankings were not empty';end if;
  if w->'checkin' is null then raise exception 'Check-in missing';end if;
  first_state:=bloom_explore(u,'checkin',gen_random_uuid(),'{}');
  if not (first_state->'checkin'->>'claimed')::boolean then raise exception 'Check-in was not claimed';end if;
  select biomoedas,dna_samples into coins,dna from profiles where user_id=u;
  w:=bloom_explore(u,'checkin',gen_random_uuid(),'{}');
  if exists(select from profiles where user_id=u and (biomoedas<>coins or dna_samples<>dna)) then raise exception 'Check-in credited twice';end if;
  update profiles set telegram_id='987654321',nickname='RankCheck' where user_id=u;
  insert into bloom_log(ticket,player,action,moment,value) values(gen_random_uuid(),u,'tower',now(),7);
  w:=bloom_explore(u,'read',gen_random_uuid(),'{}');
  if jsonb_array_length(w->'tower')<>1 or (w->'tower'->0->>'score')::int<>7 then raise exception 'New Telegram result missing';end if;
  insert into verified_matches(match_id,user_id,stage,action_count,boss,reward) values(gen_random_uuid(),u,5,1,false,0);
  select count(*) into n from get_genetic_leaderboard();
  if n<>1 then raise exception 'New campaign result missing';end if;
  update profiles set telegram_id=null where user_id=u;
  w:=bloom_explore(u,'read',gen_random_uuid(),'{}');
  if jsonb_array_length(w->'tower')<>0 then raise exception 'Non-Telegram player entered tower ranking';end if;
  select count(*) into n from get_genetic_leaderboard();
  if n<>0 then raise exception 'Non-Telegram player entered campaign ranking';end if;
  update profiles set telegram_id='987654321' where user_id=u;
  update bloom_log set moment=since_at-interval '1 second' where player=u and action='tower';
  update verified_matches set created_at=since_at-interval '1 second' where user_id=u;
  w:=bloom_explore(u,'read',gen_random_uuid(),'{}');
  if jsonb_array_length(w->'tower')<>0 then raise exception 'Old tower result returned';end if;
  select count(*) into n from get_genetic_leaderboard();
  if n<>0 then raise exception 'Old campaign result returned';end if;
  raise exception using errcode='Z0001',message='rollback successful checks';
 exception when sqlstate 'Z0001' then null;
 end;
end $$;
