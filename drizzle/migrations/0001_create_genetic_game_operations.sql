create or replace function public.update_game_identity(p_nickname text, p_avatar text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  if char_length(trim(p_nickname)) not between 2 and 24 then raise exception 'O apelido deve ter entre 2 e 24 caracteres'; end if;
  if p_avatar not in ('brasa', 'geada', 'raio', 'nova') then raise exception 'Avatar inválido'; end if;
  update public.profiles set nickname = trim(p_nickname), avatar = p_avatar, updated_at = now() where user_id = auth.uid();
  return jsonb_build_object('nickname', trim(p_nickname), 'avatar', p_avatar);
end;
$$;

create or replace function public.update_game_deck(p_deck integer[])
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  if array_length(p_deck, 1) is distinct from 6 then raise exception 'A equipe precisa de seis espécies'; end if;
  if (select count(distinct species) from unnest(p_deck) as species) <> 6 then raise exception 'Não repita espécies na equipe'; end if;
  if exists (select 1 from unnest(p_deck) as species left join public.plant_collection c on c.user_id = auth.uid() and c.species = species where c.id is null) then
    raise exception 'A equipe contém uma espécie ainda não descoberta';
  end if;
  update public.profiles set selected_deck = p_deck, updated_at = now() where user_id = auth.uid();
  return jsonb_build_object('deck', p_deck);
end;
$$;

create or replace function public.incubate_genetic(p_amount integer, p_free boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_profile record;
  v_probabilities jsonb;
  v_total numeric;
  v_roll numeric;
  v_cumulative numeric;
  v_rarity integer;
  v_species integer;
  v_pity integer;
  v_dna integer;
  v_dna_total integer := 0;
  v_duplicate boolean;
  v_reference uuid := gen_random_uuid();
  v_results jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  if p_amount not in (1, 10) then raise exception 'A incubação aceita uma ou dez sementes'; end if;
  if p_free and p_amount <> 1 then raise exception 'A incubação gratuita é individual'; end if;
  select * into v_profile from public.profiles where user_id = auth.uid() for update;
  if not found then raise exception 'Perfil não encontrado'; end if;
  if p_free and v_profile.last_free_incubation = current_date then raise exception 'A incubação gratuita de hoje já foi utilizada'; end if;
  if not p_free and v_profile.genetic_seeds < p_amount then raise exception 'Sementes Genéticas insuficientes'; end if;
  select value into v_probabilities from public.game_config where key = 'rarity_probabilities';
  if jsonb_array_length(v_probabilities) <> 7 then raise exception 'Configuração de raridades inválida'; end if;
  select sum(value::numeric) into v_total from jsonb_array_elements_text(v_probabilities);
  if abs(v_total - 100) > 0.0001 then raise exception 'As probabilidades devem totalizar 100%%'; end if;
  update public.profiles set
    genetic_seeds = genetic_seeds - case when p_free then 0 else p_amount end,
    last_free_incubation = case when p_free then current_date else last_free_incubation end,
    updated_at = now()
  where user_id = auth.uid();
  v_pity := v_profile.pity;
  for i in 1..p_amount loop
    v_roll := random() * 100;
    v_cumulative := 0;
    v_rarity := 6;
    for j in 0..6 loop
      v_cumulative := v_cumulative + (v_probabilities->>j)::numeric;
      if v_roll <= v_cumulative and v_rarity = 6 then v_rarity := j; end if;
    end loop;
    if v_pity >= 9 and v_rarity < 3 then v_rarity := 3; end if;
    v_pity := case when v_rarity >= 3 then 0 else v_pity + 1 end;
    v_species := floor(random() * 22)::integer;
    select true into v_duplicate from public.plant_collection where user_id = auth.uid() and species = v_species;
    v_duplicate := coalesce(v_duplicate, false);
    v_dna := 0;
    if v_duplicate then
      v_dna := (v_rarity + 1) * 5;
      v_dna_total := v_dna_total + v_dna;
    else
      insert into public.plant_collection (user_id, species, rarity) values (auth.uid(), v_species, v_rarity);
    end if;
    insert into public.discovery_history (user_id, species, rarity, duplicate, dna_gain, free)
      values (auth.uid(), v_species, v_rarity, v_duplicate, v_dna, p_free);
    v_results := v_results || jsonb_build_object('species', v_species, 'rarity', v_rarity, 'duplicate', v_duplicate, 'dnaGain', v_dna);
  end loop;
  update public.profiles set pity = v_pity, dna_samples = dna_samples + v_dna_total, updated_at = now() where user_id = auth.uid();
  if not p_free then
    insert into public.economy_ledger (user_id, operation, resource, amount, reference)
      values (auth.uid(), 'incubation', 'genetic_seeds', -p_amount, v_reference::text);
  end if;
  if v_dna_total > 0 then
    insert into public.economy_ledger (user_id, operation, resource, amount, reference)
      values (auth.uid(), 'duplicate', 'dna_samples', v_dna_total, v_reference::text);
  end if;
  return jsonb_build_object('results', v_results, 'dnaGain', v_dna_total, 'pity', v_pity, 'reference', v_reference);
end;
$$;

create or replace function public.metamorphose_genetic(p_collection_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_plant record;
  v_costs jsonb;
  v_dna integer;
  v_bioenergy integer;
  v_cores integer;
  v_reference uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  select * into v_plant from public.plant_collection where id = p_collection_id and user_id = auth.uid() for update;
  if not found then raise exception 'Espécie não encontrada'; end if;
  if v_plant.genetic_stage >= 4 then raise exception 'A espécie já alcançou a Ascensão Genética'; end if;
  select value into v_costs from public.game_config where key = 'evolution_costs';
  v_dna := (v_costs->'dna'->>v_plant.genetic_stage)::integer;
  v_bioenergy := (v_costs->'bioenergy'->>v_plant.genetic_stage)::integer;
  v_cores := (v_costs->'cores'->>v_plant.genetic_stage)::integer;
  if not exists (select 1 from public.profiles where user_id = auth.uid() and dna_samples >= v_dna and bioenergia >= v_bioenergy and alpha_cores >= v_cores) then
    raise exception 'Recursos insuficientes para a metamorfose';
  end if;
  update public.profiles set dna_samples = dna_samples - v_dna, bioenergia = bioenergia - v_bioenergy,
    alpha_cores = alpha_cores - v_cores, updated_at = now() where user_id = auth.uid();
  update public.plant_collection set genetic_stage = genetic_stage + 1 where id = v_plant.id;
  insert into public.economy_ledger (user_id, operation, resource, amount, reference) values
    (auth.uid(), 'metamorphosis', 'dna_samples', -v_dna, v_reference::text),
    (auth.uid(), 'metamorphosis', 'bioenergy', -v_bioenergy, v_reference::text);
  if v_cores > 0 then
    insert into public.economy_ledger (user_id, operation, resource, amount, reference)
      values (auth.uid(), 'metamorphosis', 'alpha_cores', -v_cores, v_reference::text);
  end if;
  return jsonb_build_object('collectionId', v_plant.id, 'species', v_plant.species, 'stage', v_plant.genetic_stage + 1, 'reference', v_reference);
end;
$$;

create or replace function public.claim_cultivation()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_profile record;
  v_rates jsonb;
  v_rate numeric;
  v_hours numeric;
  v_amount integer;
  v_claim uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  select * into v_profile from public.profiles where user_id = auth.uid() for update;
  if not found then raise exception 'Perfil não encontrado'; end if;
  if v_profile.last_boss < 10 then return jsonb_build_object('amount', 0, 'hours', 0, 'rate', 0); end if;
  select value into v_rates from public.game_config where key = 'cultivation_rates';
  v_rate := (v_rates->>least(9, (v_profile.last_boss / 10) - 1))::numeric;
  v_hours := least(8, greatest(0, extract(epoch from now() - v_profile.cultivation_last_claim_at) / 3600));
  v_amount := floor(v_hours * v_rate);
  if v_amount <= 0 then return jsonb_build_object('amount', 0, 'hours', v_hours, 'rate', v_rate); end if;
  insert into public.cultivation_claims (id, user_id, boss_stage, hours, amount)
    values (v_claim, auth.uid(), v_profile.last_boss, v_hours, v_amount);
  update public.profiles set biomoedas = biomoedas + v_amount, cultivation_last_claim_at = now(), updated_at = now()
    where user_id = auth.uid();
  insert into public.economy_ledger (user_id, operation, resource, amount, reference)
    values (auth.uid(), 'cultivation', 'biomoedas', v_amount, v_claim::text);
  return jsonb_build_object('amount', v_amount, 'hours', v_hours, 'rate', v_rate, 'claimId', v_claim);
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
    updated_at = now()
  where user_id = auth.uid();
  insert into public.economy_ledger (user_id, operation, resource, amount, reference) values
    (auth.uid(), 'victory', 'biomoedas', v_reward, p_match_id::text),
    (auth.uid(), 'victory', 'bioenergy', v_bioenergy, p_match_id::text),
    (auth.uid(), 'victory', 'genetic_seeds', 1, p_match_id::text);
  if v_cores > 0 then
    insert into public.economy_ledger (user_id, operation, resource, amount, reference)
      values (auth.uid(), 'boss', 'alpha_cores', v_cores, p_match_id::text);
  end if;
  return jsonb_build_object('duplicate', false, 'reward', v_reward, 'bioenergy', v_bioenergy, 'seeds', 1, 'cores', v_cores, 'highestStage', greatest(v_profile.highest_stage, p_stage + 1), 'lastBoss', case when v_boss then greatest(v_profile.last_boss, p_stage + 1) else v_profile.last_boss end);
end;
$$;

revoke execute on function public.update_game_identity(text, text) from public, anon;
revoke execute on function public.update_game_deck(integer[]) from public, anon;
revoke execute on function public.incubate_genetic(integer, boolean) from public, anon;
revoke execute on function public.metamorphose_genetic(uuid) from public, anon;
revoke execute on function public.claim_cultivation() from public, anon;
revoke execute on function public.record_verified_victory(uuid, integer, integer) from public, anon;
grant execute on function public.update_game_identity(text, text), public.update_game_deck(integer[]), public.incubate_genetic(integer, boolean), public.metamorphose_genetic(uuid), public.claim_cultivation(), public.record_verified_victory(uuid, integer, integer) to authenticated, service_role;
