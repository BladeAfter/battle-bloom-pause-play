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
  // Use the same game schema as exploration.test. Production-only TON
  // migrations require the live wallet, this suite installs wallet-test.sql.
  .filter((f) => f.endsWith(".sql") && parseInt(f) < 6)
  .sort())
  await db.exec(fs.readFileSync("drizzle/migrations/" + f, "utf8"));
await db.exec(`insert into auth.users values('${uid}','{}')`);
await db.exec(fs.readFileSync("server/ascensao-elemental.sql", "utf8"));
async function call(action, ids = [], amount = 1, free = false, ref = crypto.randomUUID()) {
  return (
    await db.query("select public.elemental_action($1,$2,$3,$4,$5) as res", [ref, action, ids, amount, free])
  ).rows[0].res;
}
for(const [amount,free] of [[1,true],[1,false],[10,false]])
  await assert.rejects(call("summon",[],amount,free),/Operação inválida/);
assert.equal((await db.query("select * from plant_collection")).rows.length, 6);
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
await db.exec(fs.readFileSync("server/hybrid-lab.sql","utf8"));
const lab=async(action,a,b,r)=> (await db.query("select public.hybrid_lab($1,$2,$3,$4) res",[action,a,b,r])).rows[0].res;
await db.exec("update profiles set dna_samples=0");
await assert.rejects(lab("start",0,1,6));
await db.exec("update profiles set dna_samples=6;insert into plant_collection(user_id,species,rarity) values(auth.uid(),6,2) on conflict do nothing");
await assert.rejects(lab("start",0,6,2));
await assert.rejects(lab("start",0,19,6));
const first=await lab("start",6,0,6);
assert.equal(first.findings[0].rank,6);
assert.equal(first.pending,6);
assert.deepEqual(first,await lab("start",0,6,6));
assert.deepEqual(first,await lab("list",0,0,0));
await assert.rejects(lab("start",0,1,6));
assert.equal((await lab("ack",6,0,0)).pending,-1);
assert.equal((await lab("start",0,1,6)).findings.length,2);
assert.equal((await db.query("select dna_samples from profiles")).rows[0].dna_samples,0);
assert.equal((await db.query("select count(*)::int n from economy_ledger where operation='hybrid'")).rows[0].n,2);
await db.exec(fs.readFileSync("server/genesis.sql","utf8"))
const req=crypto.randomUUID();
async function genesis(action, request=req,count=5,slot=0){
 return (await db.query("select public.genesis($1,$2,$3,$4) res",[action,request,count,slot])).rows[0].res
}
await assert.rejects(genesis("draw"))
const credit=()=>db.query("select public.credit_amber(auth.uid(),'verified-test',5500000000)")
await credit();await credit()
assert.equal((await genesis("state")).balance,55000)
await assert.rejects(genesis("draw",req,4))
const batch=await genesis("draw")
assert.deepEqual(batch.weights,[4950,2800,1200,350,350,250,100])
assert.equal(batch.weights.reduce((a,b)=>a+b),10000)
assert.equal(batch.history[0].drops.length,5)
assert.equal(batch.balance,10000)
assert.deepEqual(await genesis("draw"),batch)
await assert.rejects(genesis("draw",crypto.randomUUID(),1))
await assert.rejects(genesis("finish"))
await assert.rejects(genesis("reveal",req,5,5))
for(const j of [2,2,1,4,0,3])await genesis("reveal",req,5,j)
assert.equal((await genesis("state")).history[0].revealed.length,5)
assert.equal((await genesis("finish")).pending,null)
assert.equal((await genesis("draw")).balance,10000)
const single=await genesis("draw",crypto.randomUUID(),1)
assert.equal(single.balance,0)
assert.equal(single.history[0].drops.length,1)
assert.equal((await db.query("select count(*)::int n from economy_ledger where operation='genesis'")).rows[0].n,2)
for(const h of single.history) for(const d of h.drops)assert.equal((await db.query("select 1 from plant_collection where user_id=auth.uid() and id=$1 and species=$2 and rarity=$3",[d.id,d.species,d.rank])).rows.length,1)
await db.exec("set role authenticated")
await assert.rejects(credit())
await db.exec("reset role")
await db.exec(fs.readFileSync("server/mutants.sql","utf8"))
const ref=crypto.randomUUID()
const mutant=(action,id=ref)=>db.query("select mutant_collection(auth.uid(),$1,$2,$3,32,2,0) as r",[action,id,JSON.stringify({name:"Teste"})]).then(q=>q.rows[0].r)
await db.exec("update profiles set dna_samples=32")
assert.equal((await mutant("create")).dna,0)
assert.equal((await mutant("create")).items.length,1)
await assert.rejects(mutant("create",crypto.randomUUID()))
assert.equal((await mutant("equip")).items[0].slot,0)
await db.exec("set role authenticated")
await assert.rejects(mutant("create"))
await db.exec("reset role")
await db.exec(fs.readFileSync("server/player.sql","utf8"))
await assert.rejects(db.query("select garden_identity($1,$2)",["Player","m:missing"]))
assert.equal((await db.query("select garden_identity($1,$2) as r",["Player","m:"+ref])).rows[0].r.avatar,"m:"+ref)
await (await import("./finance.test.mjs")).financeTest(db,uid)
await (await import("./rewards.test.mjs")).checkRewards(db,uid)
await (await import("./starters.test.mjs")).checkStarters(db,uid)
console.log("SQL OK");
await db.close();
