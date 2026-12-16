-- Apply after ascensao-elemental.sql. Each recipe extracts one aliquot from
-- each representative. The paired aliquots are consumed once, not the plants.
begin;
alter table public.plant_collection add column if not exists hybrid_form integer check (hybrid_form between -1 and 5);
create table if not exists public.hybrid_experiments(
 user_id uuid references public.profiles(user_id) on delete cascade,
 a integer not null,b integer not null,kind integer not null,
 base integer not null,rank integer not null,started_at timestamptz not null default now(),
 source_a uuid not null,source_b uuid not null, specimen uuid not null,
 pending boolean not null default true,
 primary key(user_id,a,b)
);
alter table public.hybrid_experiments enable row level security;
revoke all on public.hybrid_experiments from public,anon,authenticated;
create unique index if not exists one_pending_experiment on public.hybrid_experiments(user_id) where pending;
create or replace function public.hybrid_lab(p_action text,p_a integer,p_b integer,p_base integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 x integer:=least(p_a,p_b); y integer:=greatest(p_a,p_b);
 left_sample public.plant_collection%rowtype; right_sample public.plant_collection%rowtype;
 result_kind integer; initial integer; first_threshold integer; second_threshold integer;
 result_rank integer; roll integer; frame integer; new_id uuid; balance integer;
begin
 select dna_samples into balance from public.profiles where user_id=u for update;
 if not found then raise exception 'Perfil indisponível'; end if;
 if p_action='ack' then
   update public.hybrid_experiments set pending=false where user_id=u and kind=p_a and pending;
 elsif p_action='start' then
   if p_a is null or p_b is null then raise exception 'Amostras inválidas'; end if;
   if x=0 and y=6 then result_kind:=6; first_threshold:=88;second_threshold:=98;
   elsif x=0 and y=1 then result_kind:=20;first_threshold:=84;second_threshold:=98;
   elsif x=2 and y=18 then result_kind:=21;first_threshold:=90;second_threshold:=99;
   else raise exception 'Amostras incompatíveis'; end if;
   if not exists(select 1 from public.hybrid_experiments where user_id=u and a=x and b=y) then
     if balance<3 then raise exception 'DNA insuficiente'; end if;
     if exists(select 1 from public.hybrid_experiments where user_id=u and pending) then raise exception 'Experimento pendente'; end if;
     select * into left_sample from public.plant_collection where user_id=u and species=x and representative for update;
     select * into right_sample from public.plant_collection where user_id=u and species=y and representative for update;
     initial:=greatest(left_sample.rarity,right_sample.rarity);
     if left_sample.id is null or right_sample.id is null or initial is distinct from p_base then raise exception 'Amostras alteradas'; end if;
     roll:=floor(random()*100);
     result_rank:=least(6,initial+case when roll<first_threshold then 0 when roll<second_threshold then 1 else 2 end);
     frame:=case when result_kind=6 then result_rank-initial when result_kind=20 then case when result_rank>initial then 4 else 3 end when result_rank>initial then 5 else -1 end;
     insert into public.plant_collection(user_id,species,rarity,representative,hybrid_form)
       values(u,result_kind,result_rank,not exists(select 1 from public.plant_collection where user_id=u and species=result_kind and representative),frame) returning id into new_id;
     insert into public.hybrid_experiments(user_id,a,b,kind,base,rank,source_a,source_b,specimen)
       values(u,x,y,result_kind,initial,result_rank,left_sample.id,right_sample.id,new_id);
     update public.profiles set dna_samples=dna_samples-3,updated_at=now() where user_id=u;
     insert into public.economy_ledger(user_id,operation,resource,amount,reference) values(u,'hybrid','dna_samples',-3,new_id::text);
   end if;
 elsif p_action is distinct from 'list' then raise exception 'Operação inválida'; end if;
 return (select jsonb_build_object('findings',coalesce(jsonb_agg(jsonb_build_object('a',a,'b',b,'kind',kind,'base',base,'rank',rank,'at',floor(extract(epoch from started_at)*1000),'id',specimen) order by started_at),'[]'::jsonb),'pending',coalesce(max(kind) filter(where pending),-1)) from public.hybrid_experiments where user_id=u);
end $$;
revoke all on function public.hybrid_lab(text,integer,integer,integer) from public,anon;
grant execute on function public.hybrid_lab(text,integer,integer,integer) to authenticated;
commit;
