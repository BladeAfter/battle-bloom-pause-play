alter table public.profiles
  add column base_level integer not null default 1;

alter table public.profiles
  add constraint profiles_base_level_check check (base_level >= 1);

insert into public.game_config (key, value) values
  ('base_upgrade', '{"biomoedas":300,"alphaCores":1,"hpPerLevel":250,"resistancePerLevel":0.03,"defensePerLevel":6}');

create or replace function public.upgrade_base()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_profile record;
  v_level integer;
  v_reference uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'Acesso não autorizado'; end if;
  select user_id, base_level, biomoedas, alpha_cores into v_profile
    from public.profiles where user_id = auth.uid() for update;
  if not found then raise exception 'Perfil não encontrado'; end if;
  if v_profile.biomoedas < 300 or v_profile.alpha_cores < 1 then
    raise exception 'Recursos insuficientes: são necessários 300 Biomoedas e 1 Núcleo Alfa';
  end if;
  v_level := v_profile.base_level + 1;
  update public.profiles set
    base_level = v_level,
    biomoedas = biomoedas - 300,
    alpha_cores = alpha_cores - 1,
    updated_at = now()
  where user_id = auth.uid();
  insert into public.economy_ledger (user_id, operation, resource, amount, reference) values
    (auth.uid(), 'base_upgrade', 'biomoedas', -300, v_reference::text),
    (auth.uid(), 'base_upgrade', 'alpha_cores', -1, v_reference::text),
    (auth.uid(), 'base_upgrade', 'base_level', 1, v_reference::text);
  return jsonb_build_object(
    'level', v_level,
    'maxHp', 1000 + (v_level - 1) * 250,
    'resistance', least(0.45, (v_level - 1) * 0.03),
    'defense', 8 + (v_level - 1) * 6,
    'reference', v_reference
  );
end;
$$;

revoke execute on function public.upgrade_base() from public, anon;
grant execute on function public.upgrade_base() to authenticated, service_role;