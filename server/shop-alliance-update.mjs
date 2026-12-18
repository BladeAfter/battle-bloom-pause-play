// Existing installations must keep the current starter deck rules and rarity settings.
import { readFileSync } from "node:fs";
const read = file => readFileSync(new URL(file, import.meta.url), "utf8");
const sql = read("./ascensao-elemental.sql");
const start = sql.indexOf("revoke execute on function public.incubate_genetic");
const end = sql.indexOf("create or replace function public.update_game_deck");
if (start < 0 || end <= start) throw Error("Check the boundaries of the elemental RPC");
console.log("begin;\n" + sql.slice(start, end) + "commit;");
console.log(read("./alliance.sql"));
console.log("notify pgrst, 'reload schema';");
