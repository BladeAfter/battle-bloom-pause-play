// Run on an isolated PGlite instance. No live players or credentials.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const uid = "'00000000-0000-0000-0000-000000000001'";
try {
  await db.exec(`
create role anon; create role authenticated; create role service_role;
create table profiles(user_id uuid primary key);
create table ton_accounts(user_id uuid primary key,ep bigint);
create table plant_collection(id uuid default gen_random_uuid() primary key,user_id uuid,species int,rarity int,genetic_stage int default 0,bioimplant int default 0,hybrid_form int,origin text,locked bool default false,representative bool);
create table genesis_batches(user_id uuid,price int,drops jsonb);
create table bloom_runs(player uuid,collected bool,squad uuid[]);
create table bloom_explorers(player uuid,duel jsonb,garden jsonb);
insert into profiles values(${uid}); insert into ton_accounts values(${uid},17);
insert into plant_collection(user_id,species,rarity,representative) values
(${uid},5,0,true),(${uid},0,0,true),(${uid},0,2,false),(${uid},0,1,false),(${uid},0,1,false);
insert into genesis_batches values (${uid},10000,'[{"species":0,"rank":2}]'),(${uid},0,'[{"species":5,"rank":6}]');
`);
  await db.exec(readFileSync(new URL("./flower-mining.sql", import.meta.url), "utf8"));
  const one = async (sql) => (await db.query(sql)).rows[0];
  const sync = async () => (await one(`select flower_sync(${uid}) as info`)).info;
  assert.equal((await sync()).daily, 125);
  assert.deepEqual(
    await one("select rarity, genetic_stage from plant_collection where species=0"),
    { rarity: 2, genetic_stage: 1 },
  );
  assert.equal((await one("select count(*) n from flower_fragments")).n, 3);
  assert.equal((await one("select count(*) n from plant_collection")).n, 2);
  await db.exec("update flower_mines set settled=settled-43200");
  await sync();
  assert.equal((await one("select ep from ton_accounts")).ep, 79);
  await db.exec("update flower_mines set settled=settled-43200");
  await db.exec(
    `insert into genesis_batches values(${uid},45000,'[{"species":0,"rank":5},{"species":0,"rank":6},{"species":0,"rank":0}]')`,
  );
  assert.equal((await sync()).daily, 400);
  assert.equal((await one("select ep from ton_accounts")).ep, 142);
  await db.exec(`insert into plant_collection(user_id,species,rarity,representative) values(${uid},0,6,false);
insert into bloom_runs select user_id,false,array[id] from plant_collection where not representative;`);
  await sync();
  assert.equal((await one("select count(*) n from plant_collection")).n, 3);
  await db.exec("update bloom_runs set collected=true");
  assert.equal((await sync()).flowers["0"].fragments, 1);
  assert.equal((await sync()).flowers["0"].fragments, 1);
  assert.equal(
    (
      await one(
        "select has_function_privilege('authenticated','flower_sync(uuid)','execute') as ok",
      )
    ).ok,
    false,
  );
  console.log("OK: paid receipts, duplicates, levels, offline EP, protected runs, permissions");
} finally {
  await db.close();
}
