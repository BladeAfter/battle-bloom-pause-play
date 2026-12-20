import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const uid = crypto.randomUUID();
const sql = (path) => db.exec(fs.readFileSync(path, "utf8"));
await db.exec(
  `create role authenticated;create role anon;create role service_role;create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb);create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;`,
);
for (const file of fs
  .readdirSync("drizzle/migrations")
  .filter((f) => f.endsWith(".sql") && parseInt(f) < 6)
  .sort())
  await sql("drizzle/migrations/" + file);
for (const name of [
  "ascensao-elemental",
  "hybrid-lab",
  "mutants",
  "starters",
  "exploration",
  "exploration",
])
  await sql("server/" + name + ".sql");
const add = (id) => db.query("insert into auth.users values($1,'{}')", [id]);
await add(uid);
const run = async (op, v = {}, req = crypto.randomUUID(), user = uid) =>
  (
    await db.query("select bloom_explore($1,$2,$3,$4) as data", [
      user,
      op,
      req,
      JSON.stringify({ n: 0, stance: 0, ...v }),
    ])
  ).rows[0].data;
const state = await run("read");
const team = state.plants.map((p) => p.id);
assert.equal(team.length, 2);
const id = crypto.randomUUID();
await Promise.all([run("send", { team }, id), run("send", { team }, id)]);
await assert.rejects(run("collect", { id }));
await assert.rejects(run("tower", { n: 1, team }));
await db.exec("update bloom_runs set due=now()");
await run("collect", { id });
await assert.rejects(run("collect", { id }));
await assert.rejects(run("tower", { n: 9, team }));
for (let n = 1; n <= 5; n++) assert.equal((await run("tower", { n, team })).peak, n);
await assert.rejects(run("tower", { n: 6, team }));
await run("mutate");
const sixth = await run("tower", { n: 6, team });
assert.equal(sixth.xp, (await run("tower", { n: 6, team })).xp);
console.log("Expedições e Torre OK");
await run("plant", { team: [team[0]] });
await db.exec("update bloom_explorers set harvested=now()-interval '48 hours'");
assert.equal((await run("read")).production, 24);
await run("harvest");
await assert.rejects(run("harvest"));
const boss = (await run("read")).raid;
for (let k = 0; k < 3; k++) await run("raid", { team, n: boss.index, stance: 1 });
await assert.rejects(run("raid", { team, n: boss.index }));
await run("daily");
await assert.rejects(run("daily"));
console.log("Jardim, raid e metas OK");
const other = crypto.randomUUID();
await add(other);
const otherTeam = (await run("read", {}, crypto.randomUUID(), other)).plants.map((p) => p.id);
await run("defend", { team: otherTeam }, crypto.randomUUID(), other);
await run("defend", { team });
assert.equal((await run("attack", { team, stance: 0 })).rating, 1015);
await assert.rejects(run("attack", { team }));
const clan = (await run("create", { name: "Flora" })).clan;
await run("apply", { id: clan }, crypto.randomUUID(), other);
const applicant = (await run("read")).members.find((x) => !x.role);
await run("approve", { id: applicant.tag });
assert.equal((await run("hunt", { team })).raidSum, 160);
await assert.rejects(run("hunt", { team }));
console.log("Arena e colônias OK");
await db.query("select bloom_pulse($1),bloom_pulse($1)", [uid]);
assert.equal((await db.query("select * from bloom_sessions")).rows.length, 1);
await db.exec("set role authenticated");
await assert.rejects(run("read"));
await assert.rejects(db.exec("select * from bloom_retention"));
console.log("Sessões e permissões OK");
await db.close();
