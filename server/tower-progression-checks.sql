-- All checks run inside a subtransaction that rolls back every test write.
do $$
declare u uuid; before_dna int; after_dna int; denied boolean:=false; i int;
begin
 begin
  select user_id into strict u from profiles order by user_id limit 1;
  delete from bloom_tower_progress where player=u;
  delete from bloom_log where player=u and action='tower';
  insert into bloom_explorers(player) values(u) on conflict do nothing;
  update bloom_explorers set peak=0 where player=u;
  select dna_samples into before_dna from profiles where user_id=u;
  for i in 1..4 loop
   update bloom_explorers set peak=i where player=u;
  end loop;
  select dna_samples into after_dna from profiles where user_id=u;
  if after_dna<>before_dna then raise exception 'DNA before milestone';end if;
  update bloom_explorers set peak=5 where player=u;
  select dna_samples into after_dna from profiles where user_id=u;
  if after_dna<>before_dna+3 then raise exception 'Expected 3 DNA';end if;
  update bloom_explorers set peak=5 where player=u;
  if (select dna_samples from profiles where user_id=u)<>after_dna then raise exception 'Repeated reward';end if;
  begin
   update bloom_explorers set peak=6 where player=u;
  exception when raise_exception then
   if sqlerrm<>'Tower daily limit: 5' then raise;end if;
   denied:=true;
  end;
  if not denied then raise exception 'Sixth floor allowed';end if;
  update bloom_tower_progress set day=(now() at time zone 'UTC')::date-1 where player=u;
  if bloom_tower_today(u)<>0 then raise exception 'Daily reset failed';end if;
  for i in 6..10 loop
   update bloom_explorers set peak=i where player=u;
  end loop;
  if (select dna_samples from profiles where user_id=u)<>before_dna+6 then raise exception 'Second milestone failed';end if;
  if has_table_privilege('authenticated','bloom_tower_progress','INSERT') then raise exception 'Unprotected progress';end if;
  raise exception using errcode='Z0001',message='tower checks passed';
 exception when sqlstate 'Z0001' then
  raise notice 'Tower checks passed; every test write rolled back';
 end;
end $$;