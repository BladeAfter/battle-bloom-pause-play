revoke all on public.deposit_reward_plans,public.deposit_reward_claims from public,anon,authenticated;
grant select on public.deposit_reward_plans,public.deposit_reward_claims to authenticated;
grant all on public.deposit_reward_plans,public.deposit_reward_claims to service_role;