// Verify the standalone ranking upgrade on the existing 0013 schema.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const player = crypto.randomUUID(),
  clan = crypto.randomUUID();
await db.exec(`create role authenticated;create role anon;create role service_role;
create schema auth;
create table auth.users(id uuid primary key,raw_user_meta_data jsonb,raw_app_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$select '${player}'::uuid$$;`);
for (const f of readdirSync("drizzle/migrations")
  .filter((f) => f.endsWith(".sql") && (parseInt(f) < 6 || parseInt(f) === 13))
  .sort())
  await db.exec(readFileSync("drizzle/migrations/" + f, "utf8"));
const load = () => db.exec(readFileSync("server/rankings.sql", "utf8"));
const get = async (id = player, mode = "explore") =>
  (await db.query("select bloom_verified_ranks($1,$2) as result", [id, mode])).rows[0].result;
const campaign = async () => (await db.query("select * from get_genetic_leaderboard()")).rows;
const now = Date.now();
const meta = (id) => ({
  telegram_id: String(id),
  telegram_is_bot: false,
  bloom_rank_since_ms: now,
});
const season = (await db.query("select (current_date-date '2026-01-01')/30 season")).rows[0].season;
await db.query("insert into bloom_clans (clan,title,research) values ($1,'Lírios',9500)", [clan]);
async function add(id, name, app) {
  // Even convincing metadata supplied by a user must not qualify them.
  await db.query("insert into auth.users values($1,$2,$3)", [
    id,
    JSON.stringify({ name, ...meta(8888) }),
    JSON.stringify(app),
  ]);
  await db.query("update profiles set last_boss=90,highest_stage=98 where user_id=$1", [id]);
  await db.query(
    "insert into bloom_explorers(player,rating,season,defense,peak) values($1,1900,$2,'{0,5}',87)",
    [id, season],
  );
}
async function score(id, value, when) {
  await db.query(
    "insert into verified_matches(match_id,user_id,stage,action_count,boss,reward,created_at) values(gen_random_uuid(),$1,$2,2,true,100,$3)",
    [id, value - 1, when],
  );
  await db.query(
    `insert into bloom_log(ticket,player,action,moment,value,detail)
    select gen_random_uuid(),$1,kind,$2,$3,$4 from unnest(array['raid','attack','hunt','tower']) as kind`,
    [id, when, value, JSON.stringify({ season, clan })],
  );
}
await add(player, "Flor", { telegram_id: "42" });
await score(player, 90, new Date(now - 60000));
assert.equal((await campaign()).length, 1);
await load();
assert.deepEqual(await campaign(), []);
await db.query("update auth.users set raw_app_meta_data=$2 where id=$1", [
  player,
  JSON.stringify(meta(42)),
]);
const today = new Date();
for (const [i, profile] of [
  { ...meta(123), telegram_is_bot: true },
  { ...meta(124), is_bot: true },
  {},
  { telegram_id: "81" },
  meta(125),
  meta(126),
].entries()) {
  const id = crypto.randomUUID();
  await add(id, i === 5 ? "HenryNftNews" : "Teste" + i, profile);
  if (i === 4) await db.query("insert into user_roles(user_id,role) values($1,'admin')", [id]);
  await score(id, 99, today);
}
assert.deepEqual(await campaign(), []);
assert.deepEqual(await get(), {
  tower: [],
  arena: [],
  arenaDivision: [],
  clanBoard: [],
  raid: { participants: 0, rank: null, board: [] },
});
// A previously installed 0014 cutoff must survive a later verified login.
await db.query(
  "update bloom_rules set settings=jsonb_set(settings,'{rankingSince}',to_jsonb($1::timestamptz)) where id",
  [new Date(now - 30000)],
);
await db.query(
  "insert into verified_matches(match_id,user_id,stage,action_count,boss,reward,created_at) values(gen_random_uuid(),$1,2,2,false,100,$2)",
  [player, new Date(now - 15000)],
);
assert.deepEqual(await campaign(), [
  { nickname: "Flor", avatar: "brasa", last_boss: 0, highest_stage: 3 },
]);
await score(player, 10, new Date());
await load();
const valid = { nickname: "Flor", score: 10 };
const results = await get();
assert.deepEqual(results.tower, [valid]);
assert.deepEqual(results.clanBoard, [{ nickname: "Lírios", score: 10 }]);
assert.deepEqual(results.arena, [{ nickname: "Flor", division: 0, score: 1010 }]);
assert.deepEqual(results.arenaDivision, [{ nickname: "Flor", score: 1010 }]);
assert.deepEqual(results.raid, { participants: 1, rank: 1, board: [valid] });
assert.deepEqual(await campaign(), [
  { nickname: "Flor", avatar: "brasa", last_boss: 10, highest_stage: 10 },
]);
assert.deepEqual(
  (
    await db.query(
      "select p.highest_stage,p.last_boss,e.peak,e.rating,c.research from profiles p join bloom_explorers e on e.player=p.user_id cross join bloom_clans c where p.user_id=$1",
      [player],
    )
  ).rows[0],
  { highest_stage: 98, last_boss: 90, peak: 87, rating: 1900, research: 9500 },
);
for (let i = 0; i < 22; i++) {
  const id = crypto.randomUUID();
  await add(id, "Guardião" + i, meta(5000 + i));
  await score(id, 20 + i, new Date());
}
const outside = await get();
assert.equal(outside.raid.board.length, 20);
assert.equal(outside.raid.participants, 23);
assert.equal(outside.raid.rank, 23);
assert.equal((await campaign()).length, 20);
await db.exec("set role authenticated");
await assert.rejects(get());
await assert.rejects(db.query("select * from bloom_rank_players"));
assert.equal((await campaign()).length, 20);
await db.exec("reset role; set role anon");
await assert.rejects(campaign());
await db.close();
console.log("Ranking verificado, reset, privacidade, limites e preservação das contas OK");
