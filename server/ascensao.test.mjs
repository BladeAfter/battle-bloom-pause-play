// Run with node after installing @electric-sql/pglite in a test workspace.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const uid = crypto.randomUUID();
await db.exec(`create role authenticated;create role anon;create role service_role;create schema auth;
create table auth.users(id uuid primary key,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;`);
for (const f of fs
  .readdirSync("drizzle/migrations")
  .filter((f) => f.endsWith(".sql"))
  .sort())
  await db.exec(fs.readFileSync("drizzle/migrations/" + f, "utf8"));
await db.exec(`insert into auth.users values('${uid}','{}')`);
await db.exec(fs.readFileSync("server/ascensao-elemental.sql", "utf8"));
async function call(action, ids = [], amount = 1, free = false, ref = crypto.randomUUID()) {
  return (
    await db.query("select public.elemental_action($1,$2,$3,$4,$5) as res", [ref, action, ids, amount, free])
  ).rows[0].res;
}
const request = crypto.randomUUID();
const a = await call("summon", [], 10, false, request);
assert.equal(a.results.length, 10);
assert.deepEqual(a, await call("summon", [], 10, false, request));
await assert.rejects(call("summon", [], 10));
await call("summon", [], 1, true);
await assert.rejects(call("summon", [], 1, true));
assert.equal((await db.query("select * from plant_collection")).rows.length, 17);
async function add(tier) {
  return (
    await db.query(
      `insert into plant_collection(user_id,species,rarity,genetic_stage,representative) select auth.uid(),0,$1,n,false from generate_series(1,3) n returning id`,
      [tier],
    )
  ).rows.map((x) => x.id);
}
const starter = (await db.query("select id from plant_collection where species=0 and representative")).rows[0].id;
for (let i = 0; i < 6; i++) {
  const ids = await add(i);
  if (i === 0) await assert.rejects(call("fuse", [starter, ...ids.slice(1)]));
  await assert.rejects(call("fuse", [ids[0], ids[0], ids[1]]));
  await call("lock", [ids[0]]);
  await assert.rejects(call("fuse", ids));
  await call("unlock", [ids[0]]);
  const fusionId = crypto.randomUUID();
  const result = await call("fuse", ids, 0, false, fusionId);
  assert.deepEqual(result, await call("fuse", ids, 0, false, fusionId));
  await assert.rejects(call("fuse", ids));
  const p = (await db.query("select * from plant_collection where id=$1", [result.id])).rows[0];
  assert.equal(p.genetic_stage, 3);
  assert.equal(p.rarity, i + 1);
}
const mixed = await add(0);
const different = await add(1);
await assert.rejects(call("fuse", [mixed[0], mixed[1], different[0]]));
await db.query("update plant_collection set species=3 where id=$1", [mixed[2]]);
await assert.rejects(call("fuse", mixed));
await db.query("update plant_collection set species=0,bioimplant=1 where id=$1", [mixed[2]]);
await assert.rejects(call("fuse", mixed));
const max = await add(6);
await assert.rejects(call("fuse", max));
await call("select", [max[0]]);
assert.equal(
  (await db.query("select id from plant_collection where species=0 and representative")).rows[0].id,
  max[0],
);
console.log("SQL OK");
await db.close();
