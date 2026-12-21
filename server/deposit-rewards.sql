-- Confirmed mainnet deposits only; administrative AV grants never create plans.
create table public.deposit_reward_plans (
  order_id uuid primary key references public.ton_orders(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  principal_ep bigint not null,
  target_ep bigint not null,
  start_day date not null,
  steps integer not null default 0,
  paid_ep bigint not null default 0
);
create index deposit_reward_plans_owner_idx on public.deposit_reward_plans(user_id,start_day);
revoke all on public.deposit_reward_plans from public,anon,authenticated;
grant select on public.deposit_reward_plans to authenticated;
grant all on public.deposit_reward_plans to service_role;
alter table public.deposit_reward_plans enable row level security;
create policy "Read own deposit reward plans" on public.deposit_reward_plans for select to authenticated using (user_id=(select auth.uid()));

create table public.deposit_reward_claims (
  match_id uuid primary key references public.garden_results(match) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  reward_day date not null,
  ordinal integer not null,
  ep bigint not null,
  unique(user_id,reward_day,ordinal)
);
revoke all on public.deposit_reward_claims from public,anon,authenticated;
grant select on public.deposit_reward_claims to authenticated;
grant all on public.deposit_reward_claims to service_role;
alter table public.deposit_reward_claims enable row level security;
create policy "Read own deposit reward claims" on public.deposit_reward_claims for select to authenticated using (user_id=(select auth.uid()));

create or replace function public.open_deposit_reward_plan() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if new.kind='deposit' then
    insert into deposit_reward_plans(order_id,user_id,principal_ep,target_ep,start_day)
    select o.id,o.user_id,o.amount,o.amount*3,(new.created_at at time zone 'UTC')::date
    from ton_orders o where o.id=new.ref and o.user_id=new.user_id
      and o.kind='deposit' and o.status='confirmed' and o.hash=new.hash
      and new.hash ~ '^[a-f0-9]{64}$' and new.nano=o.nano and new.av=o.amount
      and o.nano::numeric*10000=o.amount::numeric*1000000000
    on conflict(order_id) do nothing;
  end if;
  return new;
end $$;
revoke all on function public.open_deposit_reward_plan() from public,anon,authenticated;
create trigger open_deposit_reward_plan after insert on public.ton_events for each row execute function public.open_deposit_reward_plan();

-- Existing confirmed deposits start today, without crediting historical victories.
insert into public.deposit_reward_plans(order_id,user_id,principal_ep,target_ep,start_day)
select distinct o.id,o.user_id,o.amount,o.amount*3,(now() at time zone 'UTC')::date
from public.ton_orders o join public.ton_events e on e.ref=o.id and e.user_id=o.user_id
where o.kind='deposit' and o.status='confirmed' and e.kind='deposit'
  and o.hash=e.hash and e.hash ~ '^[a-f0-9]{64}$' and e.nano=o.nano and e.av=o.amount
  and o.nano::numeric*10000=o.amount::numeric*1000000000
on conflict(order_id) do nothing;

create or replace function public.credit_deposit_victory() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare day_utc date=(now() at time zone 'UTC')::date; n integer; total bigint=0; part bigint; plan deposit_reward_plans;
begin
  if not new.won then return new; end if;
  insert into ton_accounts(user_id) values(new.owner) on conflict do nothing;
  -- Serializes parallel wins with deposits and withdrawals for this account.
  perform 1 from ton_accounts where user_id=new.owner for update;
  if exists(select 1 from deposit_reward_claims where match_id=new.match) then return new; end if;
  select count(*)::integer into n from deposit_reward_claims where user_id=new.owner and reward_day=day_utc;
  if n>=10 then return new; end if;
  for plan in select * from deposit_reward_plans where user_id=new.owner
    and start_day<=day_utc and day_utc<start_day+80 and steps<800 for update
  loop
    -- Cumulative integer rounding retains fractions: 800 paid wins total exactly 3x.
    part:=floor(plan.target_ep::numeric*(plan.steps+1)/800)::bigint-plan.paid_ep;
    update deposit_reward_plans set steps=steps+1,paid_ep=paid_ep+part where order_id=plan.order_id;
    total:=total+part;
  end loop;
  insert into deposit_reward_claims(match_id,user_id,reward_day,ordinal,ep) values(new.match,new.owner,day_utc,n+1,total);
  if total>0 then update ton_accounts set ep=ep+total where user_id=new.owner; end if;
  return new;
end $$;
revoke all on function public.credit_deposit_victory() from public,anon,authenticated;
create trigger credit_deposit_victory after insert on public.garden_results for each row execute function public.credit_deposit_victory();

-- Returns the receipt for the verified match, never accepts a balance or reward amount.
create or replace function public.deposit_victory_receipt(u uuid,ref uuid) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
  select jsonb_build_object('ep',coalesce((select ep::text from deposit_reward_claims where user_id=u and match_id=ref),'0'));
$$;
revoke all on function public.deposit_victory_receipt(uuid,uuid) from public,anon,authenticated;
grant execute on function public.deposit_victory_receipt(uuid,uuid) to service_role;
