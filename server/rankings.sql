-- Shared eligibility, established only by a new, signed Telegram login.
-- Installing this file repeatedly never moves a player's starting line.
-- The login service owns raw_app_meta_data. Do not trust raw_user_meta_data.
create or replace view public.bloom_rank_players as
select p.user_id, p.nickname, p.avatar,
  case when a.raw_app_meta_data->>'bloom_rank_since_ms' ~ '^[1-9][0-9]{12}$'
    then to_timestamp((a.raw_app_meta_data->>'bloom_rank_since_ms')::bigint / 1000.0)
  end as since
from public.profiles p join auth.users a on a.id = p.user_id
where a.raw_app_meta_data->>'telegram_id' ~ '^[1-9][0-9]{0,15}$'
  and a.raw_app_meta_data->'telegram_is_bot' = 'false'::jsonb
  and coalesce(a.raw_app_meta_data->>'is_bot','false') = 'false'
  and a.raw_app_meta_data->>'bloom_rank_since_ms' ~ '^[1-9][0-9]{12}$'
  and not public.has_role(p.user_id,'admin')
  and lower(trim(p.nickname)) <> 'henrynftnews';
revoke all on public.bloom_rank_players from public, anon, authenticated, service_role;

-- Return only public display fields. Keep individual saves, rewards and logs intact.
create or replace function public.bloom_verified_ranks(u uuid, mode text)
returns jsonb language plpgsql stable security definer
set search_path = public, pg_temp set timezone = 'UTC' as $$
declare
  result jsonb;
  current_season integer;
  restart_at timestamptz;
begin
  -- Keep the existing reset date on databases upgraded by Lovable (0014).
  -- Older installations, including the standalone reward service, use the login stamp.
  if to_regclass('public.bloom_rules') is not null then
    select (settings->>'rankingSince')::timestamptz into restart_at
      from public.bloom_rules where id;
  end if;
  if mode = 'campaign' then
    select coalesce(jsonb_agg(s), '[]'::jsonb) into result from (
      select p.nickname, p.avatar, coalesce(max(m.stage+1) filter(where m.boss),0) last_boss,
        max(m.stage+1) highest_stage
      from public.bloom_rank_players p
      join public.verified_matches m on m.user_id=p.user_id and m.created_at>=coalesce(restart_at,p.since)
      where m.stage>=0
      group by p.user_id,p.nickname,p.avatar
      order by last_boss desc, highest_stage desc, min(m.created_at),p.user_id limit 20
    ) s;
    return result;
  elsif mode = 'boss' then
    -- Display only. The financial pool and its historical shares are independent.
    select coalesce((select pos from (
      select m.owner,rank() over(order by sum(m.world) desc) pos
      from public.reward_matches m join public.bloom_rank_players p on p.user_id=m.owner
      where m.day=current_date and m.world>0 and m.started>=coalesce(restart_at,p.since) and m.receipt is not null
      group by m.owner
    ) scores where owner=u),0) into result;
    return result;
  elsif mode <> 'explore' or mode is null then
    raise exception 'Unknown leaderboard';
  end if;

  select (current_date-date '2026-01-01')/(settings->>'days')::integer
    into strict current_season from public.bloom_rules;
  -- Apply the reset before aggregation. The same eligible raid scores drive
  -- the top 20, the participant count and the caller's rank outside the top 20.
  with raids as (
    select l.player,p.nickname,sum(l.value) score
    from public.bloom_log l join public.bloom_rank_players p on p.user_id=l.player
    where l.action='raid' and l.moment>=current_date and l.moment>=coalesce(restart_at,p.since) and l.value>0
    group by l.player,p.nickname
  ), steps as (
    select l.player,p.nickname,l.value,
      sum(l.value) over(partition by l.player order by l.moment,l.ticket) running
    from public.bloom_log l join public.bloom_rank_players p on p.user_id=l.player
    join public.bloom_explorers e on e.player=l.player
    where l.action='attack' and l.moment>=coalesce(restart_at,p.since) and l.detail->>'season'=current_season::text
      and e.season=current_season and cardinality(e.defense)>0
  ), ratings as (
    -- Replay the 1000 starting rating and 900 floor without editing matchmaking.
    select player,nickname,1000+sum(value)+greatest(0,-100-min(running)) score
    from steps group by player,nickname
  ), arena as (
    select *,least(5,greatest(0,(score-1000)/100)) division from ratings
  ), towers as (
    select l.player,p.nickname,max(l.value) score
    from public.bloom_log l join public.bloom_rank_players p on p.user_id=l.player
    where l.action='tower' and l.value>0 and l.moment>=date_trunc('week',now()) and l.moment>=coalesce(restart_at,p.since)
    group by l.player,p.nickname
  ), colonies as (
    select c.clan,c.title nickname,sum(l.value) score
    from public.bloom_log l join public.bloom_rank_players p on p.user_id=l.player
    join public.bloom_clans c on c.clan::text=l.detail->>'clan'
    where l.action='hunt' and l.value>0 and l.moment>=coalesce(restart_at,p.since)
    group by c.clan,c.title
  )
  select jsonb_build_object(
    'raid',jsonb_build_object(
      'rank',(select pos from (select player,rank() over(order by score desc) pos from raids) r where player=u),
      'participants',(select count(*) from raids),
      'board',coalesce((select jsonb_agg(r) from (select nickname,score from raids order by score desc,player limit 20) r),'[]')),
    'tower',coalesce((select jsonb_agg(r) from (select nickname,score from towers order by score desc,player limit 20) r),'[]'),
    'arena',coalesce((select jsonb_agg(r) from (select nickname,score,division from arena order by score desc,player limit 100) r),'[]'),
    'arenaDivision',coalesce((select jsonb_agg(r) from (
      select nickname,score from arena where division=coalesce((select division from arena where player=u),0)
      order by score desc,player limit 100) r),'[]'),
    'clanBoard',coalesce((select jsonb_agg(r) from (select nickname,score from colonies order by score desc,clan limit 50) r),'[]')
  ) into result;
  return result;
end $$;
revoke all on function public.bloom_verified_ranks(uuid,text) from public,anon,authenticated;
grant execute on function public.bloom_verified_ranks(uuid,text) to service_role;

-- Old clients see the same verified campaign standings.
create or replace function public.get_genetic_leaderboard()
returns table (nickname text, avatar text, last_boss integer, highest_stage integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  return query select * from jsonb_to_recordset(public.bloom_verified_ranks(auth.uid(),'campaign'))
    as r(nickname text, avatar text, last_boss integer, highest_stage integer);
end;
$$;
revoke execute on function public.get_genetic_leaderboard() from public, anon;
grant execute on function public.get_genetic_leaderboard() to authenticated, service_role;
