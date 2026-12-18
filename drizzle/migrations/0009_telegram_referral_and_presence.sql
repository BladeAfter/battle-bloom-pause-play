alter table public.profiles add column referral_code text not null default upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)) unique, add column referred_by uuid references public.profiles(user_id);
create index profiles_referred_by on public.profiles(referred_by);
create or replace function public.handle_new_game_user() returns trigger language plpgsql security definer set search_path=public as $$ declare sponsor uuid; begin
select user_id into sponsor from public.profiles where referral_code=new.raw_app_meta_data->>'bloom_invitation';
insert into public.profiles(user_id,nickname,selected_deck,telegram_id,telegram_username,last_seen_at,referred_by) values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'name',''),'Guardião'),24),array[0,5],new.raw_app_meta_data->>'telegram_id',new.raw_app_meta_data->>'telegram_username',now(),sponsor);
insert into public.plant_collection(user_id,species) values(new.id,0),(new.id,5);
insert into public.user_roles(user_id,role) values(new.id,'user');
insert into public.ton_accounts(user_id) values(new.id);
return new; end $$;
create function public.touch_player() returns void language sql security definer set search_path=public,pg_temp as $$ update public.profiles set last_seen_at=now() where user_id=(select auth.uid()) $$;
revoke all on function public.touch_player() from public,anon;
grant execute on function public.touch_player() to authenticated;