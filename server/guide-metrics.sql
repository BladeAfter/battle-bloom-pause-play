-- Read-only, operator only. Aggregate checkpoints, never export identifiers.
-- Inactivity is an estimate after 24h, excluding pauses and explicit skips.
with cohort as (
 select raw_app_meta_data->'guardian_v1' as g from auth.users
 where raw_app_meta_data->'guardian_v1'->>'version'='1'
), steps as (
 select g,n, (g->>'at')::int as reached
 from cohort cross join generate_series(0,11) n
 where (g->>'at')::int>=n and (g->>'enrolled')::boolean
)
select n as step,count(*) as started,count(*) filter(where reached>n) as completed,
 count(*) filter(where reached=n and (g->>'skipped')::boolean) as skipped,
 count(*) filter(where reached=n and not (g->>'paused')::boolean and not (g->>'skipped')::boolean
 and to_timestamp((g->>'updated')::double precision/1000)<now()-interval '24 hours') as inactive,
 round(avg((g->'times'->>n)::numeric/1000),1) as mean_step_seconds,
 round(avg((select sum(v::numeric)/1000 from jsonb_array_elements_text(g->'times') t(v)))
 filter(where reached=12),1) as mean_completed_training_seconds
from steps group by n order by n;
