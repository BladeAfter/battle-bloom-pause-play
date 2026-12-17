import assert from "node:assert/strict";
import fs from "node:fs";
export async function financeTest(db, uid) {
  await db.exec(fs.readFileSync("server/wallet-test.sql", "utf8"));
  const call = async (op, ref = crypto.randomUUID(), data = {}) =>
    (await db.query("select test_finance($1,$2,$3,$4) as r", [uid, op, ref, JSON.stringify(data)]))
      .rows[0].r;
  const address = "0:" + "a".repeat(64),
    master = "0:" + "b".repeat(64),
    treasury = "0:" + "c".repeat(64);
  await db.exec("set role authenticated");
  await assert.rejects(call("settle"));
  await db.exec("reset role");
  await assert.rejects(call("configure"));
  const before = await call("state");
  await assert.rejects(call("deposit", crypto.randomUUID(), { amount: 10000, address }));
  await db.exec(
    "insert into verified_matches(match_id,user_id,stage,action_count,reward) values(gen_random_uuid(),auth.uid(),0,1,1)",
  );
  await assert.rejects(call("mission"));
  await db.query(
    "update finance_policy set master=$1, treasury=$2,decimals=9, deposits=true,withdrawals=true,reserve_nano=15000000000,daily_ep=100",
    [master, treasury],
  );
  assert.equal((await call("mission")).ep, "100");
  assert.equal((await call("mission")).ep, "100");
  const dep = crypto.randomUUID(),
    proof = {
      address,
      master,
      treasury,
      hash: "d".repeat(64),
      network: "testnet",
      units: 1000000000,
    };
  await call("deposit", dep, { amount: 10000, address });
  await call("process", dep);
  await assert.rejects(call("settle", dep, { ...proof, master: "TON" }));
  for (let j = 0; j < 2; j++)
    assert.equal(Number((await call("settle", dep, proof)).av), Number(before.av) + 10000);
  const dup = crypto.randomUUID();
  await call("deposit", dup, { amount: 10000, address });
  await call("process", dup);
  await assert.rejects(call("settle", dup, proof));
  await db.exec("update ep_accounts set available=100000");
  const ref = crypto.randomUUID(),
    payload = { amount: 100000, fee: 1000, address };
  assert.equal((await call("withdraw", ref, payload)).held, "100000");
  await assert.rejects(call("withdraw", crypto.randomUUID(), payload));
  assert.equal((await call("fail", ref)).ep, "100000");
  const second = crypto.randomUUID();
  await call("withdraw", second, payload);
  await call("process", second);
  const res = await call("settle", second, {
    address,
    units: 9000000000,
    hash: "e".repeat(64),
    network: "testnet",
  });
  assert.equal(res.held, "0");
  assert.equal(res.events.find((e) => e.kind === "fee").nano, "1000000000");
  assert.equal(res.events.find((e) => e.kind === "withdraw").nano, "-9000000000");
  console.log("Finance OK");
}
