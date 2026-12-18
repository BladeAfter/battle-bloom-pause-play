import { checkNative } from "./native-check.mjs";
// Private job only. Never callable as a webhook. No signing key or mainnet switch.
import { Address, JettonMaster, TonClient } from "@ton/ton";
import { createClient } from "@supabase/supabase-js";
import { orderTag } from "./order-tag.mjs";
export {orderTag};
import { pathToFileURL } from "node:url";

export async function matchesTransfer(tx, order, source, destination, sender) {
  const d = tx.description,
    msg = tx.inMessage;
  if (
    tx.now < Math.floor(Date.parse(order.created_at) / 1000) ||
    tx.now > Date.now() / 1000 - 120 ||
    d.type !== "generic" ||
    d.aborted ||
    d.destroyed ||
    d.computePhase.type !== "vm" ||
    !d.computePhase.success ||
    d.computePhase.exitCode !== 0 ||
    !d.actionPhase?.success ||
    d.actionPhase.resultCode !== 0 ||
    tx.endStatus !== "active" ||
    msg?.info.type !== "internal" ||
    msg.info.bounced ||
    !source.equals(msg.info.src) ||
    !destination.equals(msg.info.dest)
  )
    return false;
  try {
    const body = msg.body.beginParse();
    return (
      body.loadUint(32) === 0x178d4519 &&
      body.loadUintBig(64) === (await orderTag(order.id)) &&
      body.loadCoins() === BigInt(order.jettonUnits) &&
      body.loadAddress().equals(sender)
    );
  } catch {
    return false;
  }
}
export async function reconcile() {
  const env = process.env;
  const destination=env.MUTANT_TESTNET_TREASURY||env.MUTANT_HOT_WALLET_REFERENCE;
  if (
    env.MUTANT_FINANCE_ENV !== "isolated-testnet" ||
    !destination
  )
    throw Error("TESTNET configuration required");
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  async function call(name, args = {}) {
    const { error, data } = await db.rpc(name, args);
    if (error) throw Error("Reconciliation failed: " + error.code);
    return data;
  }
  const ton = new TonClient({
    endpoint: "https://testnet.toncenter.com/api/v2/jsonRPC",
    apiKey: env.TESTNET_TONCENTER_KEY,
  });
  const master = env.MUTANT_TESTNET_MASTER?ton.open(JettonMaster.create(Address.parse(env.MUTANT_TESTNET_MASTER))):null;
  const treasury = Address.parse(destination);
  const orders = await call("testnet_processing");
  for (const o of orders) {
    if (
      (o.master&&(!master||!master.address.equals(Address.parse(o.master)))) ||
      !treasury.equals(Address.parse(o.treasury))
    )
      continue;
    const wallet = Address.parse(o.address);
    if (wallet.equals(treasury)) continue;
    const [from, to] = o.kind === "deposit" ? [wallet, treasury] : [treasury, wallet];
    if(o.master===null){await checkNative(ton,o,from,to,call);continue}
    const source = await master.getWalletAddress(from),
      dest = await master.getWalletAddress(to);
    const txs = await ton.getTransactions(dest, { limit: 100, archival: true });
    for (const tx of txs) {
      if (!(await matchesTransfer(tx, o, source, dest, from))) continue;
      const hash = tx.hash();
      const included = await ton.getTransaction(dest, tx.lt.toString(), hash.toString("base64"));
      if (!included?.hash().equals(hash)) continue;
      await call("test_finance", {
        u: o.owner,
        op: "settle",
        req: o.id,
        v: {
          network: "testnet",
          address: o.address,
          hash: hash.toString("hex"),
          units: o.units,
          jettonUnits: o.jettonUnits,
          master: o.master,
          treasury: o.treasury,
        },
      });
      break;
    }
  }
  if (env.BLOOM_ALLIANCE_APPROVED === "true") await call("reconcile_purchases");
  if (env.MUTANT_REWARDS_ENABLED === "true") await call("reward_close");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await reconcile();
