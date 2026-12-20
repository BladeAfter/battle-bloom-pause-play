import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const uid = crypto.randomUUID();
const sql = (path) => db.exec(fs.readFileSync(path, "utf8"));
await db.exec(
  `create role authenticated;create role anon;create role service_role;create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb,raw_app_meta_data jsonb);create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;`,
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
  "rankings",
  "exploration",
  "exploration",
])
  await sql("server/" + name + ".sql");
let telegramId = 1000;
const add = (id) => db.query("insert into auth.users values($1,'{}',$2)", [id,JSON.stringify({
  telegram_id:String(++telegramId),telegram_is_bot:false,bloom_rank_since_ms:Date.now()-10000
})]);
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
async function battle(n) {
  const key = crypto.randomUUID();
  let d = await run("tower", { n, team }, key);
  assert.equal((await run("tower", { n, team }, key)).duel.id, key);
  if (n === 1) {
    await assert.rejects(run("send", { team }));
    await assert.rejects(run("strike", { id: key, n: 2 }));
    await assert.rejects(run("tower", { n, team }));
  }
  while (d.duel.state === "active") {
    const v = { id: key, n: d.duel.turn, stance: d.duel.threat };
    const ticket = crypto.randomUUID();
    d = await run("strike", v, ticket);
    if (n === 1 && v.n === 0) {
      assert.equal((await run("strike", v, ticket)).duel.turn, 1);
      await assert.rejects(run("strike", v));
    }
  }
  assert.equal(d.duel.state, "won");
  await run("retreat", { id: key });
  return d;
}
for (let n = 1; n <= 5; n++) assert.equal((await battle(n)).peak, n);
await assert.rejects(run("tower", { n: 6, team }));
await run("mutate");
const beforeSixth = await run("read");
const sixth = await battle(6);
assert.equal(sixth.xp, beforeSixth.xp + sixth.duel.xp);
assert.equal(sixth.xp, (await battle(6)).xp);
await db.exec(
  "update bloom_log set moment=now()-interval '2 minutes' where action in ('strike','tower_start','retreat')",
);
console.log("Expedições e Torre OK");
await run("plant", { team: [team[0]] });
await db.exec("update bloom_explorers set harvested=now()-interval '48 hours'");
assert.equal((await run("read")).production, 24);
await run("harvest");
await assert.rejects(run("harvest"));
const boss = (await run("read")).raid;
await assert.rejects(run("raid", { team, n: boss.index }));
for (let attempt = 0; attempt < 3; attempt++) {
  const start = crypto.randomUUID();
  let r = (await run("raid_begin", { team, n: boss.index }, start)).raid;
  const id = r.battle.id;
  assert.equal(r.hits, attempt);
  assert.equal((await run("raid_begin", { team, n: boss.index }, start)).raid.battle.id, id);
  await assert.rejects(run("raid_begin", { team, n: boss.index }));
  await assert.rejects(run("raid_turn", { id: crypto.randomUUID(), n: 0 }));
  await assert.rejects(run("raid_turn", { id, n: 1 }));
  await assert.rejects(run("raid_turn", { id, n: 0, slot: 5 }));
  for (let n = 0; n < 6 && r.battle.state === "active"; n++) {
    const ticket = crypto.randomUUID(),
      v = { n, id, slot: n % 3 === 0 ? 1 : 0, damage: 999999 };
    const prev = r.hp;
    r = (await run("raid_turn", v, ticket)).raid;
    assert.equal(r.hits, attempt + 1);
    assert.equal(r.hp, prev - r.battle.hit);
    assert.equal(
      r.battle.fighters.reduce((sum, f) => sum + f.hit + f.dot, 0),
      r.battle.hit,
    );
    if (n === 1 && r.battle.fighters[0].s === 0) assert.ok(r.battle.fighters[0].dot > 0);
    assert.deepEqual((await run("raid_turn", v, ticket)).raid.battle, r.battle);
    await assert.rejects(run("raid_turn", v));
    if (n === 0) await assert.rejects(run("raid_turn", { id, n: 1, slot: 1 }));
  }
  assert.equal(r.battle.state, "done");
  assert.equal(
    r.battle.fighters.reduce((a, f) => a + f.total, 0),
    r.battle.damage,
  );
  assert.ok(r.battle.damage <= r.battle.budget);
  assert.equal(r.battle.xp, 2 + Math.min(3, Math.floor(r.battle.damage / 150)));
  assert.deepEqual((await run("read")).raid.battle, r.battle);
}
await assert.rejects(run("raid_begin", { team, n: boss.index }));
await db.exec("update bloom_log set moment=now()-interval '2 minutes' where action='raid_turn'");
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
const leader = (await run("read")).members.find((m) => m.role === 3);
const guest = (op, v = {}) => run(op, v, crypto.randomUUID(), other);
await assert.rejects(guest("kick", { id: leader.tag }));
await assert.rejects(run("dissolve"));
await assert.rejects(run("kick", { id: leader.tag }));
await run("promote", { id: applicant.tag });
await assert.rejects(guest("kick", { id: leader.tag }));
await assert.rejects(guest("succession", { id: leader.tag }));
await run("kick", { id: applicant.tag });
assert.equal((await guest("read")).clan, null);
await guest("apply", { id: clan });
await run("reject", { id: applicant.tag });
assert.equal((await guest("read")).clan, null);
await guest("apply", { id: clan });
await run("approve", { id: applicant.tag });
assert.equal((await guest("leave")).clan, null);
await guest("apply", { id: clan });
await run("approve", { id: applicant.tag });
assert.equal((await run("succession", { id: applicant.tag })).clan, null);
assert.equal((await guest("read")).role, 3);
assert.equal((await guest("dissolve")).clan, null);
console.log("Arena e colônias OK");
await db.query("select bloom_pulse($1),bloom_pulse($1)", [uid]);
assert.equal((await db.query("select * from bloom_sessions")).rows.length, 1);
await assert.rejects(run("patrol", { n: 100 }));
await db.query("update profiles set highest_stage=10 where user_id=$1", [uid]);
await assert.rejects(run("patrol"));
await db.query(
  "insert into verified_matches(match_id,user_id,stage,action_count,boss,reward) values(gen_random_uuid(),$1,9,8,true,250)",
  [uid],
);
const initial = await run("patrol", { n: 99 });
assert.equal(initial.patrol.stage, 10);
await assert.rejects(run("patrol"));
await assert.rejects(run("return_afk", { cycles: 100 }));
const shift = (hours) =>
  db.query(
    "update bloom_explorers set patrol_start=patrol_start-make_interval(hours=>$2) where player=$1",
    [uid, hours],
  );
await shift(7);
const request = crypto.randomUUID();
const claim = () => run("return_afk", {}, request);
await Promise.all([claim(), claim()]);
const returned = await run("read");
assert.equal(returned.xp, initial.xp + 3);
assert.equal(returned.patrol.nextMinutes, 300);
await assert.rejects(run("return_afk"));
await shift(500);
assert.equal((await run("read")).patrol.cycles, 28);
assert.equal((await run("return_afk")).xp, initial.xp + 87);
assert.equal(
  (await db.query("select sum(amount)::int as energy from economy_ledger where operation='patrol'"))
    .rows[0].energy,
  87,
);
assert.equal((await run("read", {}, crypto.randomUUID(), other)).patrol.started, null);
console.log("Patrulha AFK OK");
const before = await run("read");
const schedule = { coins: [10, 10, 10, 10, 10, 20, 30], dna: [0, 0, 0, 0, 0, 0, 1] };
const balances = async () =>
  (await db.query("select biomoedas,dna_samples from profiles where user_id=$1", [uid])).rows[0];
const starting = await balances();
const claimId = crypto.randomUUID();
await Promise.all([run("checkin", { n: 999 }, claimId), run("checkin")]);
assert.equal((await run("checkin", {}, claimId)).xp, before.xp + 1);
for (let day = 2; day <= 8; day++) {
  await db.query(
    "update bloom_log set moment=moment-interval '3 days' where player=$1 and action='checkin'",
    [uid],
  );
  await db.query(
    "update economy_ledger set reference=$2 where user_id=$1 and operation='checkin' and reference=current_date::text",
    [uid, "past-" + day],
  );
  assert.deepEqual((await run("read")).checkin, { ...schedule, total: day - 1, claimed: false });
  const visit = await run("checkin");
  assert.deepEqual(visit.checkin, { ...schedule, total: day, claimed: true });
  assert.equal(visit.xp, before.xp + day + Number(day >= 7));
  assert.equal(visit.dayCount, before.dayCount);
  const coins = schedule.coins.slice(0, day).reduce((a, b) => a + b) + Number(day === 8) * 10;
  assert.deepEqual(await balances(), {
    biomoedas: starting.biomoedas + coins,
    dna_samples: starting.dna_samples + Number(day >= 7),
  });
  assert.equal(
    (
      await db.query(
        "select count(*)::int n from economy_ledger where user_id=$1 and operation='checkin'",
        [uid],
      )
    ).rows[0].n,
    day + Number(day >= 7),
  );
}
assert.equal((await run("read", {}, crypto.randomUUID(), other)).checkin.total, 0);
console.log("Check-in UTC, duplicatas, faltas, isolamento e limite de XP OK");
// Two players enter while only one point remains. A stale turn cannot grant a second kill.
const contenders = await Promise.all(
  [crypto.randomUUID(), crypto.randomUUID()].map(async (player) => {
    await add(player);
    const play = (op, args = {}, ticket = crypto.randomUUID()) => run(op, args, ticket, player);
    const d = await play("read");
    const started = await play("raid_begin", { n: d.raid.index, team: d.plants.map((p) => p.id) });
    const turn = { n: 0, id: started.raid.battle.id };
    return { play, turn };
  }),
);
await db.exec("update bloom_titans set hp=1 where day=current_date");
const [winner, late] = contenders;
await assert.rejects(late.play("raid_turn", winner.turn));
const lastTicket = crypto.randomUUID();
const kill = await winner.play("raid_turn", winner.turn, lastTicket);
assert.equal(kill.raid.hp, 0);
assert.equal(kill.raid.battle.kill, true);
assert.equal(kill.raid.damage, 1);
assert.equal(kill.raid.battle.phase, 3);
assert.equal((await winner.play("raid_turn", winner.turn, lastTicket)).xp, kill.xp);
assert.equal((await late.play("read")).raid.battle.state, "done");
const missed = await late.play("raid_turn", late.turn);
assert.equal(missed.raid.hits, 0);
assert.equal(missed.raid.battle.kill, false);
assert.equal(missed.raid.battle.xp, 0);
await assert.rejects(late.play("shared"));
assert.equal((await winner.play("shared")).xp, kill.xp + 10);
await assert.rejects(winner.play("shared"));
console.log("Último golpe, isolamento e vitória compartilhada OK");
await db.exec("set role authenticated");
await assert.rejects(run("read"));
await assert.rejects(db.exec("select * from bloom_retention"));
console.log("Sessões e permissões OK");
await db.close();
