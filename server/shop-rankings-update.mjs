// Apply only the changed RPCs. Do not reinstall the wallet or the treasury.
import { readFileSync } from "node:fs";
const read = file => readFileSync(new URL(file, import.meta.url), "utf8");
function rpc(file, name) {
  const source = read(file);
  const start = source.indexOf("create or replace function public." + name + "(");
  const end = source.indexOf("end $$;", start);
  if (start < 0 || end < start) throw Error("Missing function " + name);
  return source.slice(start, end + 7);
}
console.log(`begin;
${read("./rankings.sql")}
${rpc("./genesis.sql", "genesis")}
revoke all on function public.genesis(text,uuid,integer,integer) from public,anon;
grant execute on function public.genesis(text,uuid,integer,integer) to authenticated;
do $update$
begin
  if to_regprocedure('public.reward_action(uuid,text,jsonb)') is not null then
    execute $body$${rpc("./rewards.sql", "reward_action")}$body$;
  end if;
end $update$;
notify pgrst, 'reload schema';
commit;`);
