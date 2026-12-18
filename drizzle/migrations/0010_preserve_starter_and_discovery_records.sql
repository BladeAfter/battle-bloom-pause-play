alter table public.profiles add column if not exists starter_journey boolean not null default false, add column if not exists welcome_pending boolean not null default false;
alter table public.plant_collection add column if not exists origin text;
create unique index if not exists starter_once on public.plant_collection(user_id,species) where origin='Starter';
create table if not exists public.starter_receipts(owner uuid primary key references public.profiles(user_id) on delete cascade,telegram_id bigint unique,granted_at timestamptz not null default now(),welcomed_at timestamptz);
grant all on public.starter_receipts to service_role;
alter table public.starter_receipts enable row level security;
create or replace function public.handle_new_game_user() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$ declare sponsor uuid; begin
select user_id into sponsor from public.profiles where referral_code=new.raw_app_meta_data->>'bloom_invitation';
insert into public.profiles(user_id,nickname,selected_deck,telegram_id,telegram_username,last_seen_at,referred_by,starter_journey,welcome_pending) values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'name',''),'Guardião'),24),array[0,5],new.raw_app_meta_data->>'telegram_id',new.raw_app_meta_data->>'telegram_username',now(),sponsor,true,true);
insert into public.starter_receipts(owner,telegram_id) values(new.id,(new.raw_app_meta_data->>'telegram_id')::bigint);
insert into public.plant_collection(user_id,species,origin) values(new.id,0,'Starter'),(new.id,5,'Starter');
insert into public.user_roles(user_id,role) values(new.id,'user');
insert into public.ton_accounts(user_id) values(new.id);
return new; end $$;
create or replace function public.welcome_guardians() returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
if auth.uid() is null then raise exception 'Autenticação necessária'; end if;
update profiles set welcome_pending=false where user_id=(select auth.uid()) and starter_journey and welcome_pending;
if found then update starter_receipts set welcomed_at=now() where owner=(select auth.uid()); end if;
end $$;
revoke all on function public.welcome_guardians() from public,anon;
grant execute on function public.welcome_guardians() to authenticated;
create or replace function public.protect_guardians() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$ declare team int[]; is_new boolean; begin
select selected_deck,starter_journey into team,is_new from profiles where user_id=old.user_id for update;
if not found or not is_new then return case when tg_op='DELETE' then old else new end; end if;
if tg_op='UPDATE' and new.user_id=old.user_id and new.species=old.species and new.origin is not distinct from old.origin then return new; end if;
if (old.origin='Starter' and (select count(distinct species) from plant_collection where user_id=old.user_id)<=2) or (old.representative and old.species=any(team)) then raise exception 'Guardião protegido'; end if;
return case when tg_op='DELETE' then old else new end; end $$;
create or replace trigger protect_guardians before delete or update of user_id,species,origin on public.plant_collection for each row execute function public.protect_guardians();
do $$ declare definition text; begin
select pg_get_functiondef('public.genesis(text,uuid,integer,integer)'::regprocedure) into definition;
definition:=replace(definition,'v_species integer; plant uuid;','v_species integer; plant uuid; v_duplicate boolean;');
definition:=replace(definition,'insert into plant_collection(user_id,species,rarity,representative)', 'v_duplicate:=exists(select 1 from plant_collection p where p.user_id=u and p.species=v_species); insert into plant_collection(user_id,species,rarity,representative)');
definition:=replace(definition,'result:=result||jsonb_build_array', 'insert into discovery_history(user_id,species,rarity,duplicate,dna_gain,free) values(u,v_species,rank,v_duplicate,0,false); result:=result||jsonb_build_array');
execute definition;
end $$;