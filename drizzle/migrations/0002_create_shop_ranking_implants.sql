insert into public.game_config (key, value) values ('store_prices', '{"genetic_seed":150,"bioenergy_100":200,"seed_pack_crystal":1,"bioimplant":3}');

create or replace function public.get_genetic_leaderboard()
returns table (nickname text, avatar text, last_boss integer, highest_stage integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  return query select p.nickname, p.avatar, p.last_boss, p.highest_stage from public.profiles p
    order by p.last_boss desc, p.highest_stage desc, p.updated_at asc limit 20;
end;
$$;
revoke execute on function public.get_genetic_leaderboard() from public, anon;
grant execute on function public.get_genetic_leaderboard() to authenticated, service_role;

create or replace function public.purchase_resource(p_item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_prices jsonb;
  v_cost integer;
  v_reference uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  if p_item not in ('genetic_seed', 'bioenergy_100', 'seed_pack_crystal', 'bioimplant') then raise exception 'Item inválido'; end if;
  select value into v_prices from public.game_config where key = 'store_prices';
  v_cost := (v_prices->>p_item)::integer;
  if p_item = 'genetic_seed' then
    update public.profiles set biomoedas = biomoedas - v_cost, genetic_seeds = genetic_seeds + 1, updated_at = now()
      where user_id = auth.uid() and biomoedas >= v_cost;
  elsif p_item = 'bioenergy_100' then
    update public.profiles set biomoedas = biomoedas - v_cost, bioenergia = bioenergia + 100, updated_at = now()
      where user_id = auth.uid() and biomoedas >= v_cost;
  elsif p_item = 'seed_pack_crystal' then
    update public.profiles set mutation_crystals = mutation_crystals - v_cost, genetic_seeds = genetic_seeds + 5, updated_at = now()
      where user_id = auth.uid() and mutation_crystals >= v_cost;
  else
    update public.profiles set alpha_cores = alpha_cores - v_cost, bioimplants = bioimplants + 1, updated_at = now()
      where user_id = auth.uid() and alpha_cores >= v_cost;
  end if;
  if not found then raise exception 'Recursos insuficientes'; end if;
  insert into public.economy_ledger (user_id, operation, resource, amount, reference) values
    (auth.uid(), 'shop_cost', p_item, -v_cost, v_reference::text),
    (auth.uid(), 'shop_item', p_item, 1, v_reference::text);
  return jsonb_build_object('item', p_item, 'cost', v_cost, 'reference', v_reference);
end;
$$;

create or replace function public.equip_bioimplant(p_collection_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_reference uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  update public.profiles set bioimplants = bioimplants - 1, updated_at = now() where user_id = auth.uid() and bioimplants >= 1;
  if not found then raise exception 'Você não possui Bioimplantes'; end if;
  update public.plant_collection set bioimplant = bioimplant + 1 where id = p_collection_id and user_id = auth.uid() and bioimplant < 3;
  if not found then
    update public.profiles set bioimplants = bioimplants + 1 where user_id = auth.uid();
    raise exception 'A espécie já possui três Bioimplantes';
  end if;
  insert into public.economy_ledger (user_id, operation, resource, amount, reference)
    values (auth.uid(), 'bioimplant', 'bioimplants', -1, v_reference::text);
  return jsonb_build_object('collectionId', p_collection_id, 'reference', v_reference);
end;
$$;

create or replace function public.record_verified_victory(p_match_id uuid, p_stage integer, p_action_count integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_profile record;
  v_match uuid;
  v_boss boolean := (p_stage + 1) % 10 = 0;
  v_reward integer := 100 + (p_stage + 1) * 15;
  v_bioenergy integer := case when (p_stage + 1) % 10 = 0 then 50 else 20 end;
  v_cores integer := case when (p_stage + 1) % 10 = 0 then 2 else 0 end;
  v_crystals integer := case when (p_stage + 1) % 10 = 0 then 1 else 0 end;
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  if p_stage < 0 or p_action_count < 0 then raise exception 'Resultado inválido'; end if;
  select * into v_profile from public.profiles where user_id = auth.uid() for update;
  if p_stage > v_profile.highest_stage then raise exception 'Esta fase ainda está bloqueada'; end if;
  insert into public.verified_matches (match_id, user_id, stage, action_count, boss, reward)
    values (p_match_id, auth.uid(), p_stage, p_action_count, v_boss, v_reward)
    on conflict (match_id) do nothing returning match_id into v_match;
  if v_match is null then return jsonb_build_object('duplicate', true, 'reward', 0); end if;
  update public.profiles set
    highest_stage = greatest(highest_stage, p_stage + 1),
    last_boss = case when v_boss then greatest(last_boss, p_stage + 1) else last_boss end,
    biomoedas = biomoedas + v_reward,
    bioenergia = bioenergia + v_bioenergy,
    genetic_seeds = genetic_seeds + 1,
    alpha_cores = alpha_cores + v_cores,
    mutation_crystals = mutation_crystals + v_crystals,
    updated_at = now()
  where user_id = auth.uid();
  insert into public.economy_ledger (user_id, operation, resource, amount, reference) values
    (auth.uid(), 'victory', 'biomoedas', v_reward, p_match_id::text),
    (auth.uid(), 'victory', 'bioenergy', v_bioenergy, p_match_id::text),
    (auth.uid(), 'victory', 'genetic_seeds', 1, p_match_id::text);
  if v_cores > 0 then
    insert into public.economy_ledger (user_id, operation, resource, amount, reference)
      values (auth.uid(), 'boss', 'alpha_cores', v_cores, p_match_id::text),
      (auth.uid(), 'boss', 'mutation_crystals', v_crystals, p_match_id::text);
  end if;
  return jsonb_build_object('duplicate', false, 'reward', v_reward, 'bioenergy', v_bioenergy, 'seeds', 1, 'cores', v_cores, 'crystals', v_crystals, 'highestStage', greatest(v_profile.highest_stage, p_stage + 1), 'lastBoss', case when v_boss then greatest(v_profile.last_boss, p_stage + 1) else v_profile.last_boss end);
end;
$$;

revoke execute on function public.purchase_resource(text) from public, anon;
revoke execute on function public.equip_bioimplant(uuid) from public, anon;
revoke execute on function public.record_verified_victory(uuid, integer, integer) from public, anon;
grant execute on function public.purchase_resource(text), public.equip_bioimplant(uuid), public.record_verified_victory(uuid, integer, integer) to authenticated, service_role;
