import { test } from "node:test";
import assert from "node:assert/strict";
import { Address, beginCell } from "@ton/ton";
import { orderTag, matchesTransfer } from "./testnet-reconcile.mjs";
test("binds Jetton transfer to order, amount and derived wallets", () => {
  const [source, dest, sender] = [1, 2, 3].map((i) => new Address(0, Buffer.alloc(32, i)));
  const order = {
    id: crypto.randomUUID(),
    jettonUnits: "1000000000",
    created_at: new Date(Date.now() - 600000).toISOString(),
  };
  const tx = {
    now: Math.floor(Date.now() / 1000) - 240,
    endStatus: "active",
    description: {
      type: "generic",
      actionPhase: { success: true, resultCode: 0 },
      computePhase: { type: "vm", success: true, exitCode: 0 },
    },
    inMessage: {
      info: { type: "internal", src: source, dest },
      body: beginCell()
        .storeUint(0x178d4519, 32)
        .storeUint(orderTag(order.id), 64)
        .storeCoins(1000000000n)
        .storeAddress(sender)
        .endCell(),
    },
  };
  assert(matchesTransfer(tx, order, source, dest, sender));
  assert(!matchesTransfer(tx, order, dest, source, sender));
  assert(!matchesTransfer(tx, { ...order, id: crypto.randomUUID() }, source, dest, sender));
  assert(!matchesTransfer(tx, { ...order, jettonUnits: "1" }, source, dest, sender));
  tx.description.aborted = true;
  assert(!matchesTransfer(tx, order, source, dest, sender));
});
