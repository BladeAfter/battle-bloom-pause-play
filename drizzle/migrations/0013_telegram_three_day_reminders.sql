alter policy own_read on public.telegram_preferences using(user_id=(select auth.uid()));
alter policy admin_read on public.telegram_announcements using((select public.has_role((select auth.uid()),'admin')));
alter table public.telegram_preferences add column next_reminder_at timestamptz not null default now()+interval '3 days';
create index telegram_reminder_due on public.telegram_preferences(next_reminder_at) where reminders;
create function public.queue_telegram_reminders() returns void language sql security definer set search_path=public as $$
with picked as (select user_id,next_reminder_at from telegram_preferences where reminders and next_reminder_at<=now() order by next_reminder_at,user_id limit 20 for update skip locked), moved as (update telegram_preferences p set next_reminder_at=now()+interval '3 days' from picked where p.user_id=picked.user_id returning p.user_id,picked.next_reminder_at)
insert into telegram_deliveries(user_id,reminder_key,message,scheduled_at) select user_id,next_reminder_at::text,'🌱 Seu jardim espera por você! Volte ao MutaBloom para continuar sua aventura.',now() from moved on conflict(user_id,reminder_key) do nothing;
$$;
revoke all on function public.queue_telegram_reminders() from public,anon,authenticated;
grant execute on function public.queue_telegram_reminders() to service_role;