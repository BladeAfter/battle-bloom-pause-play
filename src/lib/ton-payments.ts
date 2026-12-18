import { Address, type Transaction } from "@ton/core";
export const TON_CHAIN = "-239" as const;
export const AV_PER_TON = 10000;
export const NANO_PER_EP = 100000;
export const TON_TREASURY = "UQC_7CuEw9QFCF-pbLS5OGDd_IhKL7YMr-6_QVfTpdWahXec";
export function depositQuote(tons: number) {
  if (!Number.isSafeInteger(tons) || tons < 1 || tons > 10000) throw Error("Quantidade inválida");
  return { av: tons * AV_PER_TON, nano: (BigInt(tons) * 1000000000n).toString() };
}
export function withdrawalNano(ep: number) {
  if (!Number.isSafeInteger(ep) || ep < 1 || ep > 1000000000) throw Error("Quantidade inválida");
  return (BigInt(ep) * BigInt(NANO_PER_EP)).toString();
}
export type TonOrder = { id: string; user_id: string; kind: "deposit" | "withdraw"; status: string; address: string; treasury: string; nano: string; created_at: string };
export function matchesTonPayment(tx: Transaction, order: TonOrder, now = Date.now()) {
  const d = tx.description, msg = tx.inMessage;
  const created = Date.parse(order.created_at) / 1000;
  if (!Number.isFinite(created) || tx.now < Math.floor(created) || tx.now > now / 1000 - 120 ||
      d.type !== "generic" || d.aborted || d.destroyed || d.computePhase.type !== "vm" ||
      !d.computePhase.success || d.computePhase.exitCode !== 0 ||
      (d.actionPhase && (!d.actionPhase.success || d.actionPhase.resultCode !== 0)) ||
      tx.endStatus !== "active" || msg?.info.type !== "internal" || msg.info.bounced ||
      msg.info.value.coins !== BigInt(order.nano)) return false;
  try {
    const from = Address.parse(order.kind === "deposit" ? order.address : order.treasury);
    const to = Address.parse(order.kind === "deposit" ? order.treasury : order.address);
    if (from.equals(to) || !from.equals(msg.info.src) || !to.equals(msg.info.dest)) return false;
    const body = msg.body.beginParse();
    return body.loadUint(32) === 0 && body.remainingRefs === 0 && body.loadStringTail() === "MB:" + order.id;
  } catch { return false; }
}
