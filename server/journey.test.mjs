import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite(),
  u = "'00000000-0000-4000-8000-000000000001'";
try {
  await db.exec(`
 create role anon;create role authenticated;create role service_role;create schema auth;
 create table auth.users(id uuid,raw_app_meta_data jsonb);
 create table profiles(user_id uuid primary key, starter_journey boolean, dna_samples int,bioenergia int,created_at timestamptz default now(),updated_at timestamptz);
 create table verified_matches(user_id uuid,stage int,boss boolean,created_at timestamptz);
 create table ton_accounts(user_id uuid primary key,av bigint default 0,ep bigint default 0);
 create table economy_ledger(user_id uuid,operation text,resource text,amount int,reference text,unique(user_id,operation,resource,reference));
 create table plant_collection(user_id uuid,genetic_stage int,species int,id uuid default gen_random_uuid(),origin text default 'Starter',representative bool default true,locked bool default false);
 create table bloom_explorers(player uuid,duel jsonb);
 create table bloom_members(player uuid,role int);
 create table bloom_log(player uuid,action text,value int,detail jsonb);
 create table bloom_runs(player uuid,collected boolean,due timestamptz,squad uuid[]);
 create table bloom_sessions(player uuid,touched timestamptz,started timestamptz);
 create table flower_mines(owner uuid,species int,rank int,fragments int,settled bigint,primary key(owner,species));
 insert into profiles values(${u},true,0,0);
 insert into auth.users values(${u},'{"telegram_id":"123"}');
 `);
  await db.exec(readFileSync(new URL("./journey.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("./retention-metrics.sql", import.meta.url), "utf8"));
  const query = async (sql) => (await db.query(sql)).rows;
  const run = async (op = "read", day = 0, choice = "null") =>
    (await query(`select guardian_journey(${u},'${op}',${day},'pt-BR',${choice}) as j`))[0].j;
  const notices = () => query("select * from guardian_notice()");
  assert.equal(await run(), null);
  await db.exec(`insert into verified_matches values(${u},0,false,now())`);
  assert.equal((await run()).unlocked, 1);
  await assert.rejects(run("claim", 2));
  await assert.rejects(run("hatch"));
  await db.exec(`insert into plant_collection values(${u},0,0),(${u},0,5)`);
  assert.deepEqual((await run()).choices, [0, 5]);
  await assert.rejects(run("claim", 1, 3));
  await assert.rejects(run("claim", 1));
  await db.exec(
    `insert into bloom_runs select ${u},false,now(),array[id] from plant_collection where species=5`,
  );
  await assert.rejects(run("claim", 1, 5));
  await db.exec("delete from bloom_runs");
  await Promise.all([run("claim", 1, 0), run("claim", 1, 5)]);
  assert.deepEqual(await query("select genetic_stage from plant_collection order by species"), [
    { genetic_stage: 1 },
    { genetic_stage: 0 },
  ]);
  assert.deepEqual(await query("select * from ton_accounts"), []);
  await db.exec("update guardian_journeys set won_at=now()-interval '8 days'");
  assert.deepEqual(await notices(), []);
  await run("enable");
  assert.equal((await notices())[0].kind, "seed");
  assert.deepEqual(await notices(), []);
  assert.equal((await run("hatch")).scout, (await run("hatch")).scout);
  await assert.rejects(run("claim", 7));
  await assert.rejects(run("claim", 5));
  await db.exec(`insert into bloom_members values(${u},1);
 insert into bloom_log values(${u},'raid',42,'{}'),(${u},'attack',-10,'{"rival":"x"}');
 insert into bloom_runs values(${u},true,now()),(${u},false,now())`);
  assert.deepEqual(await notices(), []);
  await db.exec("update guardian_journeys set last_notice=now()-interval '25 hours'");
  await run("disable");
  assert.deepEqual(await notices(), []);
  await run("enable");
  assert.equal((await notices())[0].kind, "trip");
  for (const i of [2, 3, 4, 5, 6, 7]) {
    await run("claim", i);
    await run("claim", i);
  }
  assert.equal((await run()).claimed.length, 7);
  assert.deepEqual(await query("select dna_samples,bioenergia from profiles"), [
    { dna_samples: 4, bioenergia: 20 },
  ]);
  assert.deepEqual(await query("select rank,fragments from flower_mines"), [
    { rank: -1, fragments: 1 },
  ]);
  assert.equal((await query("select count(*)::int n from economy_ledger"))[0].n, 5);
  const track = () =>
    db.exec(
      `select guardian_signal(${u},'[{"event":"loaded","ms":932},{"event":"battle","ms":940},{"event":"planted","ms":2000},{"event":"stage2","ms":36000}]')`,
    );
  await track();
  await track();
  await assert.rejects(db.exec(`select guardian_signal(${u},'[{"event":"fake_win","ms":100}]')`));
  const metrics = async () =>
    (
      await query(
        "select entries::int,loaded::int,typical_load_ms::int,battles::int,planted::int,first_wins::int,stage_two::int,d1_pct::int,d3_pct::int,d7_pct::int from guardian_retention(current_date-10)",
      )
    )[0];
  const cohort = {
    entries: 1,
    loaded: 1,
    typical_load_ms: 932,
    battles: 1,
    planted: 1,
    first_wins: 1,
    stage_two: 1,
    d1_pct: null,
    d3_pct: null,
    d7_pct: null,
  };
  assert.deepEqual(await metrics(), cohort);
  await db.exec(`update profiles set created_at=current_date-9;update verified_matches set created_at=current_date-9;
 insert into bloom_sessions values(${u},current_date-8,current_date-8),(${u},current_date-2,current_date-2);
 insert into profiles values('00000000-0000-4000-8000-000000000002',true,0,0,current_date-9);
 insert into auth.users values('00000000-0000-4000-8000-000000000002','{"telegram_id":"456","telegram_is_bot":true}');`);
  assert.deepEqual(await metrics(), { ...cohort, d1_pct: 100, d3_pct: 0, d7_pct: 100 });
  await db.exec("set role authenticated");
  await assert.rejects(metrics());
  await assert.rejects(track());
  await assert.rejects(run("claim", 1));
  console.log("Journey, hatch, reminder limits, retention cohorts and permissions passed");
} finally {
  await db.close();
}
