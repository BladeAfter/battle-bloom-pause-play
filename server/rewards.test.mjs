import fs from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
export async function checkRewards(db, uid) {
  await db.exec("alter table auth.users add column if not exists raw_app_meta_data jsonb");
  await db.query("update auth.users set raw_app_meta_data=$2 where id=$1",[uid,JSON.stringify({
    telegram_id:"4",telegram_is_bot:false,bloom_rank_since_ms:Date.now()-10000
  })]);
  for (const file of ["rankings", "ambassador", "alliance", "alliance-test", "rewards"])
    await db.exec(fs.readFileSync("server/" + file + ".sql", "utf8"));
  const update = execFileSync(process.execPath, ["server/shop-rankings-update.mjs"], { encoding: "utf8" });
  await db.exec(update);
  await db.exec(update);
  const one = async (q, ...a) => (await db.query("select " + q + " as r", a)).rows[0].r;
  const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID(), uid],
    admin = crypto.randomUUID();
  for (const id of [...ids.slice(0, 3), admin])
    await db.query("insert into auth.users values($1,'{}')", [id]);
  await db.query("insert into user_roles(user_id,role) values($1,'admin')", [admin]);
  await db.query("update profiles set nickname='Staff', last_boss=10 where user_id=$1", [admin]);
  await db.query("update profiles set nickname='HenryNftNews' where user_id=$1", [ids[0]]);
  assert.equal(await one("(select count(*) from get_genetic_leaderboard() where nickname in ('Staff','HenryNftNews'))"), 0);
  const api = (fn, user, op, v = {}) => one(fn + "($1,$2,$3)", user, op, JSON.stringify(v));
  const read = (i) => api("alliance", ids[i], "state", { tg: i + 1, tier: 0, offset: 0 });
  let code = null;
  for (const [i, user] of ids.entries()) {
    await one("alliance_join($1,$2,$3)", user, i + 1, code);
    code = (await read(i)).code;
    assert.equal((await api("alliance", user, "code", {tg:i+1})).code,code);
    await assert.rejects(api("alliance", user, "code", {tg:i+2}));
    assert.match(code, /^[A-Z0-9]{8}$/);
  }
  await one("alliance_join($1,1,$2)", ids[0], code);
  assert.deepEqual(
    (await read(0)).tiers.map((x) => x.players),
    [1, 1, 1],
  );
  assert.equal((await read(3)).tiers[0].players, 0);
  await assert.rejects(one("alliance_join($1,1,null)", admin));
  await assert.rejects(api("alliance_admin", uid, "admin"));
  const check = async (verdict) => {
    const nonce = crypto.randomUUID();
    await one("ambassador($1,4,'begin',$2,null,null)", uid, nonce);
    return one("ambassador($1,4,'claim',$2,$3,null)", uid, nonce, verdict);
  };
  assert.equal((await check("unavailable")).credited, 0);
  assert.equal((await check("verified")).credited, 2);
  assert.equal((await check("inactive")).streak, 0);
  assert.equal((await check("verified")).credited, 0);
  assert.equal((await one("ambassador($1,null,'admin',null,null,null)", admin)).today, 2);
  await db.exec("set role authenticated");
  await assert.rejects(read(0));
  await assert.rejects(one("record_verified_victory(gen_random_uuid(),0,1)"));
  await db.exec("reset role;update money_orders set status='fail' where status='processing'");
  const settings = {
    ...(await api("reward_action", admin, "admin")),
    unit: 100000,
    cap: 1000,
    daily: 10000,
    paused: false,
  };
  await api("reward_action", admin, "configure", settings);
  await one("reward_income('receipt-one','ads',2000000000)");
  await one("reward_income('receipt-one','ads',2000000000)");
  assert.equal((await api("reward_action", admin, "admin")).fund, 1000000000);
  const options = {
    enabled: true,
    rates: [300, 200, 100],
    daily_limit: 500,
    delay_hours: 1,
    minimum_wins: 1,
    maximum: 200000000,
  };
  await assert.rejects(
    api("alliance_admin", admin, "configure", { ...options, rates: [300, 200, 101] }),
  );
  await api("alliance_admin", admin, "configure", options);
  const order = crypto.randomUUID(),
    address = "0:" + "8".repeat(64);
  const pay = (op, v = {}) => one("test_finance($1,$2,$3,$4)", uid, op, order, JSON.stringify(v));
  await pay("deposit", { amount: 10000, address });
  await pay("process");
  await pay("settle", {
    address,
    hash: "8".repeat(64),
    network: "testnet",
    units: 1000000000,
    jettonUnits: "1000000000",
    master: "0:" + "b".repeat(64),
    treasury: "0:" + "c".repeat(64),
  });
  assert.equal((await read(0)).pending, "0");
  const prior = await one("(select request_id from genesis_draw order by created_at desc limit 1)");
  await one("genesis('reveal',$1,1,0)", prior);
  await one("genesis('finish',$1,1,0)", prior);
  await one("genesis('draw',$1,1,0)", crypto.randomUUID());
  const purchase = await one(
    "(select id from money_events where kind='purchase' order by created_at desc limit 1)",
  );
  await db.exec(
    "select testnet_processing();select reconcile_purchases();select reconcile_purchases()",
  );
  const consume = () => one("alliance_consume($1,$2)", purchase, order);
  assert.equal(await consume(), await consume());
  assert.deepEqual(await Promise.all([0, 1, 2].map(async (i) => (await read(i)).pending)), [
    "100",
    "200",
    "300",
  ]);
  const queue = (await api("alliance_admin", admin, "admin")).queue;
  const c = queue.find((x) => x.level === 1);
  await api("alliance_admin", admin, "review", c);
  await assert.rejects(api("alliance_admin", admin, "approve", { ...c, cleared: true }));
  await db.exec("update referral_commissions set after_at=now()");
  await api("alliance_admin", admin, "approve", { ...c, cleared: true });
  assert.equal((await read(2)).approved, "0");
  assert.equal((await read(2)).credited, "300");
  await api("alliance_admin", admin, "approve", { ...c, cleared: true });
  for (let i = 0; i < 2; i++) await api("alliance_admin", admin, "credit", c);
  assert.equal((await read(2)).credited, "300");
  assert.equal(await one("(select available::int from ep_accounts where owner=$1)", ids[2]), 300);
  const withdrawal = crypto.randomUUID();
  const wallet = (op, args = {}) =>
    one("test_finance($1,$2,$3,$4)", ids[2], op, withdrawal, JSON.stringify(args));
  const statement = await wallet("state");
  assert.equal(statement.ep, "300");
  assert.equal(statement.av, "0");
  assert.equal(statement.events.filter(e => e.kind === "commission").length, 1);
  // Use a lower minimum in this test transaction only.
  await db.exec("begin;update finance_policy set minimum=300");
  const held = await wallet("withdraw",{amount:300,fee:1000,gramUnit:100000,address:"0:"+"4".repeat(64)});
  assert.equal(held.ep,"0");
  assert.equal(held.held,"300");
  assert.equal((await wallet("fail")).ep,"300");
  await db.exec("rollback");
  const rewards = (op, data) => api("reward_action", uid, op, data);
  const state = await rewards("state");
  const activeDays = () => one("(select weighted_active_days::int from reward_active_reference where owner=$1)",uid);
  assert.equal(await activeDays(),0);
  assert.equal(state.boss.pool, 1500);
  const ticket = { matchId: crypto.randomUUID(), roster: { stage: 0 }, raid: -1 };
  await rewards("begin", ticket);
  await rewards("guard", ticket);
  const input = {
    ...ticket,
    stage: 0,
    loss: false,
    actions: 4,
    score: 5000,
    bonus: 0,
    fingerprint: "a",
    energy: 300,
    gp: 3000,
    ticks: 40,
    kills: 10,
  };
  assert.equal((await rewards("finish", input)).points, 5000);
  assert.equal((await rewards("finish", input)).duplicate, true);
  const raid = { ...ticket, matchId: crypto.randomUUID(), raid: state.boss.index };
  await rewards("begin", raid);
  await rewards("guard", raid);
  await rewards("finish", { ...input, ...raid, fingerprint: "b", boss: 1000, contribution: 6000 });
  assert.equal((await rewards("state")).boss.rank, 1);
  assert.equal(await activeDays(),1);
  await db.query("insert into user_roles(user_id,role) values ($1,'admin')", [uid]);
  assert.equal((await rewards("state")).boss.rank, 0);
  await db.query("delete from user_roles where user_id=$1 and role='admin'", [uid]);
  assert.equal((await rewards("state")).boss.hp, state.boss.max - 1000);
  await db.exec(
    "insert into reward_days select current_date-1,budgets,unit,cap,runs,boss,max_hp,hp,weights,false from reward_days; update reward_matches set day=current_date-1; delete from reward_days where day=current_date;select reward_close();select reward_close()",
  );
  assert.equal((await rewards("state")).balance, "1000");
  assert.equal((await api("reward_action", admin, "admin")).fund, 900000000);
  await db.exec(fs.readFileSync("server/christmas-test.sql","utf8").replace("2026-12-01","2000-01-01").replace("2027-01-01","2100-01-01"));
  await db.exec("update finance_policy set master=null, decimals=9, gram_unit=100000, gram_av=10000, treasury='0:'||repeat('c',64), deposits=true");
  const treasury = "0:"+"c".repeat(64);
  const collection = () => one("christmas_collection($1)",uid);
  for (const [i,amount] of [20000,30000,200000].entries()) {
    const id = crypto.randomUUID();
    const run = (op,v) => one("test_finance($1,$2,$3,$4)",uid,op,id,JSON.stringify(v));
    const before = await collection();
    const pending = await run("deposit",{amount,address,treasury,rate:10000,native:true});
    const proof = {comment:"MB:"+id,units:amount*100000,treasury,address,network:"testnet",hash:String(i+1).repeat(64)};
    await assert.rejects(run("settle",{...proof,comment:"wrong"}));
    assert.deepEqual(await collection(),before);
    const settled = await run("settle",proof);
    assert.equal(+settled.av,+pending.av+amount);
    assert.equal((await run("settle",proof)).av,settled.av);
    assert.deepEqual((await collection()).flowers,[[2],[2,3,5],[2,3,5,7,10]][i]);
  }
  assert.equal((await one("christmas_collection($1)",ids[0])).flowers,null);
  console.log("Alliance, Ambassador and Reward Treasury OK");
}
