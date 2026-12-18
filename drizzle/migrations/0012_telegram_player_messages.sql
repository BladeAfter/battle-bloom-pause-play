create table public.telegram_preferences (user_id uuid primary key references public.profiles(user_id) on delete cascade, chat_id text not null check(chat_id ~ '^[0-9]{1,16}$'), announcements boolean not null default false, reminders boolean not null default false, last_seen_at timestamptz not null default now());
grant select,insert,update on public.telegram_preferences to authenticated; grant all on public.telegram_preferences to service_role;
alter table public.telegram_preferences enable row level security;
create policy own_read on public.telegram_preferences for select to authenticated using (user_id=auth.uid());
-- Changes go through the authenticated server, which derives the signed Telegram ID.
create table public.telegram_announcements (id uuid primary key default gen_random_uuid(), created_by uuid not null references public.profiles(user_id), message text not null check(length(message) between 1 and 3500), category text not null check(category in ('news','events')), scheduled_at timestamptz not null default now(), created_at timestamptz not null default now());
create index telegram_announcements_creator on public.telegram_announcements(created_by);
grant select on public.telegram_announcements to authenticated; grant all on public.telegram_announcements to service_role;
alter table public.telegram_announcements enable row level security;
create policy admin_read on public.telegram_announcements for select to authenticated using(public.has_role(auth.uid(),'admin'));
create table public.telegram_deliveries (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id) on delete cascade, announcement_id uuid references public.telegram_announcements(id) on delete cascade, reminder_key text, message text not null, scheduled_at timestamptz not null, status text not null default 'pending' check(status in ('pending','sending','sent','failed','cancelled')), completed_at timestamptz, unique(user_id,announcement_id), unique(user_id,reminder_key));
create index telegram_delivery_pending on public.telegram_deliveries(status,scheduled_at);
create index telegram_delivery_user on public.telegram_deliveries(user_id);
create index telegram_delivery_announcement on public.telegram_deliveries(announcement_id);
grant all on public.telegram_deliveries to service_role;
alter table public.telegram_deliveries enable row level security;
create function public.queue_telegram_announcement(p_message text,p_category text,p_schedule timestamptz) returns uuid language plpgsql security definer set search_path=public as $$ declare v_id uuid; begin
if not public.has_role(auth.uid(),'admin') then raise exception 'Admin required'; end if;
insert into telegram_announcements(created_by,message,category,scheduled_at) values(auth.uid(),btrim(p_message),p_category,p_schedule) returning id into v_id;
insert into telegram_deliveries(user_id,announcement_id,message,scheduled_at) select user_id,v_id,btrim(p_message),p_schedule from telegram_preferences where announcements;
return v_id; end $$;
revoke all on function public.queue_telegram_announcement(text,text,timestamptz) from public,anon;
grant execute on function public.queue_telegram_announcement(text,text,timestamptz) to authenticated;
create function public.claim_telegram_deliveries() returns table(id uuid,chat_id text,message text) language sql security definer set search_path=public as $$
with cancelled as (update telegram_deliveries d set status='cancelled' from telegram_preferences p where d.user_id=p.user_id and d.status='pending' and ((d.announcement_id is not null and not p.announcements) or (d.reminder_key is not null and not p.reminders))), picked as (select d.id from telegram_deliveries d join telegram_preferences p on p.user_id=d.user_id where d.status='pending' and d.scheduled_at<=now() and ((d.announcement_id is not null and p.announcements) or (d.reminder_key is not null and p.reminders)) order by d.scheduled_at,d.id limit 20 for update of d skip locked), claimed as (update telegram_deliveries d set status='sending' from picked where d.id=picked.id returning d.id,d.user_id,d.message) select c.id,p.chat_id,c.message from claimed c join telegram_preferences p on p.user_id=c.user_id;
$$;
revoke all on function public.claim_telegram_deliveries() from public,anon,authenticated;
grant execute on function public.claim_telegram_deliveries() to service_role;