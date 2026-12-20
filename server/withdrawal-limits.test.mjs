import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const u = crypto.randomUUID();
await db.exec(`create role authenticated;create role anon;create role service_role;
create schema auth;create function auth.uid() returns uuid language sql as $$select '${u}'::uuid$$;
create table profiles(user_id uuid primary key);
insert into profiles values('${u}');
create table ton_accounts(user_id uuid primary key,ep bigint,held bigint);
insert into ton_accounts values('${u}',90000,0);
create table ton_orders(user_id uuid,kind text,status text,nano bigint);
insert into ton_orders values('${u}','deposit','confirmed',1000000000),('${u}','deposit','pending',9000000000),(gen_random_uuid(),'deposit','confirmed',9000000000);
create table economy_ledger(user_id uuid,operation text,resource text,amount int,reference text unique);`);
const file = readdirSync("drizzle/migrations").find((x) => x.startsWith("0009"));
for (const path of ["drizzle/migrations/" + file, "server/withdrawal-limits.sql"])
  await db.exec(readFileSync(path, "utf8"));
const request = (amount, id = crypto.randomUUID()) =>
  db.query("select manual_ton_withdrawal($1,$2,$3,$4) result", [
    u,
    id,
    amount,
    "UQ" + "a".repeat(46),
  ]);
await assert.rejects(request(9999), /minimum/);
const id = crypto.randomUUID();
assert.equal((await request(10000, id)).rows[0].result.net_nano, 900000000);
await request(10000, id);
await assert.rejects(request(10001), /cap/);
await request(10000);
await assert.rejects(request(10000), /cap/);
assert.equal((await db.query("select count(*)::int n from economy_ledger")).rows[0].n, 2);
await db.close();
console.log("Withdrawal limits OK");
