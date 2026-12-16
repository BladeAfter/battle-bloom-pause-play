create type public.app_role as enum ('admin', 'user');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default 'Guardião' check (char_length(nickname) between 2 and 24),
  avatar text not null default 'brasa' check (avatar in ('brasa', 'geada', 'raio', 'nova')),
  biomoedas integer not null default 500 check (biomoedas >= 0),
  bioenergia integer not null default 300 check (bioenergia >= 0),
  genetic_seeds integer not null default 12 check (genetic_seeds >= 0),
  dna_samples integer not null default 0 check (dna_samples >= 0),
  alpha_cores integer not null default 0 check (alpha_cores >= 0),
  mutation_crystals integer not null default 0 check (mutation_crystals >= 0),
  bioimplants integer not null default 0 check (bioimplants >= 0),
  highest_stage integer not null default 0 check (highest_stage >= 0),
  last_boss integer not null default 0 check (last_boss >= 0),
  selected_deck integer[] not null default '{0,5,3,1,2,7}',
  pity integer not null default 0 check (pity >= 0),
  last_free_incubation date,
  cultivation_last_claim_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);

create table public.plant_collection (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  species integer not null check (species between 0 and 21),
  rarity integer not null default 0 check (rarity between 0 and 6),
  genetic_stage integer not null default 0 check (genetic_stage between 0 and 4),
  bioimplant integer not null default 0 check (bioimplant >= 0),
  acquired_at timestamptz not null default now(),
  unique (user_id, species)
);

create table public.discovery_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  species integer not null,
  rarity integer not null,
  duplicate boolean not null default false,
  dna_gain integer not null default 0,
  free boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.economy_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  operation text not null,
  resource text not null,
  amount integer not null,
  reference text not null,
  created_at timestamptz not null default now(),
  unique (user_id, operation, resource, reference)
);

create table public.verified_matches (
  match_id uuid primary key,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  stage integer not null,
  action_count integer not null,
  boss boolean not null default false,
  reward integer not null,
  created_at timestamptz not null default now()
);

create table public.cultivation_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  boss_stage integer not null,
  hours numeric not null,
  amount integer not null,
  claimed_at timestamptz not null default now()
);

create table public.game_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create index plant_collection_user_idx on public.plant_collection(user_id);
create index discovery_history_user_created_idx on public.discovery_history(user_id, created_at desc);
create index economy_ledger_user_created_idx on public.economy_ledger(user_id, created_at desc);
create index verified_matches_user_created_idx on public.verified_matches(user_id, created_at desc);
create index cultivation_claims_user_created_idx on public.cultivation_claims(user_id, claimed_at desc);
create index user_roles_user_idx on public.user_roles(user_id);

grant select on public.profiles, public.plant_collection, public.discovery_history, public.economy_ledger, public.verified_matches, public.cultivation_claims, public.game_config, public.user_roles to authenticated;
grant all on public.profiles, public.plant_collection, public.discovery_history, public.economy_ledger, public.verified_matches, public.cultivation_claims, public.game_config, public.user_roles to service_role;
grant select, insert on public.discovery_history to authenticated;
grant select, insert on public.economy_ledger to authenticated;
grant select, insert on public.verified_matches to authenticated;
grant select, insert on public.cultivation_claims to authenticated;
grant usage, select on sequence public.discovery_history_id_seq to authenticated;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.plant_collection enable row level security;
alter table public.discovery_history enable row level security;
alter table public.economy_ledger enable row level security;
alter table public.verified_matches enable row level security;
alter table public.cultivation_claims enable row level security;
alter table public.game_config enable row level security;

create policy "Users read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read own roles" on public.user_roles for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read own plants" on public.plant_collection for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read own discoveries" on public.discovery_history for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read own ledger" on public.economy_ledger for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read own matches" on public.verified_matches for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read own cultivation" on public.cultivation_claims for select to authenticated using ((select auth.uid()) = user_id);
create policy "Signed in users read config" on public.game_config for select to authenticated using (true);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.handle_new_game_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, nickname)
  values (new.id, left(coalesce(nullif(new.raw_user_meta_data->>'name', ''), 'Guardião'), 24));
  insert into public.plant_collection (user_id, species)
  select new.id, species from (values (0), (5), (3), (1), (2), (7)) as starter(species);
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  return new;
end;
$$;

create trigger on_auth_game_user_created
after insert on auth.users
for each row execute function public.handle_new_game_user();

insert into public.game_config (key, value) values
  ('rarity_probabilities', '[50,28,14,6,1.70,0.29,0.01]'),
  ('cultivation_rates', '[100,250,450,700,1000,1350,1750,2200,2800,3500]'),
  ('evolution_costs', '{"dna":[20,40,80,160],"bioenergy":[100,200,400,800],"cores":[0,0,1,2]}'),
  ('difficulty', '{"healthPerStage":0.12,"baseEnemies":45}'),
  ('incubation_limits', '{"dailyFree":1,"pityThreshold":10}');
