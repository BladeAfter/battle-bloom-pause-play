// Read TON transactions on the trusted backend only. A submitted BOC is never a receipt.
export function matchesNative(tx, order, from, to, now = Date.now()) {
  const d = tx.description,
    msg = tx.inMessage;
  const issued = Date.parse(order.created_at) / 1000;
  if (
    !Number.isFinite(issued) ||
    tx.now < Math.floor(issued) ||
    tx.now > now / 1000 - 120 ||
    order.master != null ||
    from.equals(to) ||
    d.type !== "generic" ||
    d.aborted ||
    d.destroyed ||
    d.computePhase.type !== "vm" ||
    !d.computePhase.success ||
    d.computePhase.exitCode !== 0 ||
    (d.actionPhase && (!d.actionPhase.success || d.actionPhase.resultCode !== 0)) ||
    tx.endStatus !== "active" ||
    msg?.info.type !== "internal" ||
    msg.info.bounced ||
    !from.equals(msg.info.src) ||
    !to.equals(msg.info.dest) ||
    msg.info.value.coins !== BigInt(order.units)
  )
    return false;
  try {
    const body = msg.body.beginParse();
    return (
      body.loadUint(32) === 0 &&
      body.remainingRefs === 0 &&
      body.loadStringTail() === "MB:" + order.id
    );
  } catch {
    return false;
  }
}
export async function checkNative(ton, order, from, to, call) {
  const txs = await ton.getTransactions(to, { limit: 100, archival: true });
  for (const tx of txs) {
    if (!matchesNative(tx, order, from, to)) continue;
    const bytes = new Uint8Array(tx.hash());
    const included = await ton.getTransaction(
      to,
      tx.lt.toString(),
      btoa(String.fromCharCode(...bytes)),
    );
    if (
      !included ||
      !matchesNative(included, order, from, to) ||
      !bytes.every((x, i) => x === included.hash()[i])
    )
      continue;
    await call("test_finance", {
      u: order.owner,
      op: "settle",
      req: order.id,
      v: {
        address: order.address,
        treasury: order.treasury,
        units: order.units,
        network: "testnet",
        comment: "MB:" + order.id,
        hash: Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join(""),
      },
    });
    return;
  }
  // Expire only after a complete scan over the payment window, never on RPC errors or a short history.
  if (
    order.kind === "deposit" &&
    order.status === "pending" &&
    Date.now() > Date.parse(order.created_at) + 16 * 60000 &&
    txs.length &&
    txs.some((tx) => tx.now < Date.parse(order.created_at) / 1000)
  ) {
    await call("test_finance", { u: order.owner, op: "expire", req: order.id, v: {} });
  }
}
