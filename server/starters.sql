-- Apply after ascensao-elemental.sql, hybrid-lab.sql and mutants.sql.
-- No backfill of plants, formations, resources or progress.
begin;
alter table public.profiles add column if not exists starter_journey boolean not null default false;
alter table public.profiles add column if not exists welcome_pending boolean not null default false;
alter table public.profiles alter column selected_deck set default '{0,5}'::int[];
alter table public.plant_collection add column if not exists origin text;
create unique index if not exists starter_once on public.plant_collection(user_id,species) where origin='Starter';
-- Do not expose Telegram IDs through profiles or player-facing queries.
create table if not exists public.starter_receipts(
 owner uuid primary key references public.profiles(user_id) on delete cascade,
 telegram_id bigint unique check(telegram_id>0), granted_at timestamptz not null default now(), welcomed_at timestamptz);
alter table public.starter_receipts enable row level security;
revoke all on public.starter_receipts from public,anon,authenticated,service_role;

create or replace function public.handle_new_game_user() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 tg bigint:=(to_jsonb(new)->'raw_app_meta_data'->>'telegram_id')::bigint;
 name_value text:=left(trim(new.raw_user_meta_data->>'name'),24);
begin
 -- Telegram IDs come only from the signed-login service's protected metadata.
 if tg is not null and exists(select from auth.users a where a.id<>new.id and to_jsonb(a)->'raw_app_meta_data'->>'telegram_id'=tg::text)
 then raise exception 'Telegram account already registered';end if;
 insert into public.profiles(user_id,nickname,selected_deck,starter_journey,welcome_pending)
 values(new.id,case when length(name_value)>=2 then name_value else 'Guardião' end,array[0,5],true,true)
 on conflict(user_id) do nothing;
 if not found then return new;end if;
 insert into public.starter_receipts(owner,telegram_id) values(new.id,tg);
 insert into public.plant_collection(user_id,species,genetic_stage,origin,representative)
 values(new.id,0,0,'Starter',true),(new.id,5,0,'Starter',true);
 insert into public.user_roles(user_id,role) values(new.id,'user');
 return new;
end $$;

create or replace function public.welcome_guardians() returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required';end if;
 update public.profiles set welcome_pending=false where user_id=auth.uid() and starter_journey and welcome_pending;
 if found then update public.starter_receipts set welcomed_at=now() where owner=auth.uid();end if;
end $$;
revoke all on function public.welcome_guardians() from public,anon;
grant execute on function public.welcome_guardians() to authenticated;

create or replace function public.protect_guardians() returns trigger language plpgsql security definer set search_path='' as $$
declare team int[];is_new boolean;
begin
 select selected_deck,starter_journey into team,is_new from public.profiles where user_id=old.user_id for update;
 if not found or not is_new then return case when tg_op='DELETE' then old else new end;end if;
 if tg_op='UPDATE' and new.user_id=old.user_id and new.species=old.species and new.origin is not distinct from old.origin then return new;end if;
 if (old.origin='Starter' and (select count(distinct species) from public.plant_collection where user_id=old.user_id)<=2)
 or (old.representative and old.species=any(team)) then raise exception 'Protected guardian';end if;
 return case when tg_op='DELETE' then old else new end;
end $$;
drop trigger if exists protect_guardians on public.plant_collection;
create trigger protect_guardians before delete or update of user_id,species,origin on public.plant_collection
 for each row execute function public.protect_guardians();

-- Protect even a future recipe using the pair. The newly generated specimen
-- is not part of the inventory available before the experiment.
create or replace function public.protect_starter_samples() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.profiles where user_id=new.user_id and starter_journey for update;
 if found and exists(select from public.plant_collection where user_id=new.user_id and origin='Starter' and id in (new.source_a,new.source_b))
    and (select count(distinct species) from public.plant_collection where user_id=new.user_id and id<>new.specimen)<=2
 then raise exception 'Protected guardian';end if;
 return new;
end $$;
drop trigger if exists protect_starter_samples on public.hybrid_experiments;
create trigger protect_starter_samples before insert on public.hybrid_experiments
 for each row execute function public.protect_starter_samples();

create or replace function public.update_game_deck(p_deck integer[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); n int:=cardinality(p_deck);
begin
 perform 1 from public.profiles where user_id=u for update;
 if not found or n is null or n not between 2 and 6 or array_ndims(p_deck)<>1 or
 (select count(*) from public.plant_collection where user_id=u and representative and species=any(p_deck))<>n
 then raise exception 'Invalid team';end if;
 update public.profiles set selected_deck=p_deck,updated_at=now() where user_id=u;
 return jsonb_build_object('deck',p_deck);
end $$;
commit;
