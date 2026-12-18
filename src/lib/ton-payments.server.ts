import { Address, Cell, loadTransaction, type Transaction } from "@ton/core";
import { TON_TREASURY, realTransfersReady, type TonOrder } from "./ton-payments";
import { gardenRpc } from "./garden-rpc.server";
import type { Statement } from "./finance";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/udc_ton_center";
export async function tonCenter<T>(path: string, params: Record<string, string> = {}) {
  const key = process.env["UDC_TON_CENTER_API_KEY"], auth = process.env["LOVABLE_API_KEY"];
  if (!key || !auth) throw Error("Conexão TON Center indisponível");
  const response = await fetch(`${GATEWAY_URL}/api/v2/${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${auth}`, "X-Connection-Api-Key": key }, signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const body = await response.text();
    console.error("TON Center", response.status, body);
    throw Error(`TON Center [${response.status}]: ${body}`);
  }
  const reply = await response.json() as { ok: boolean; result: T; error?: string };
  if (!reply.ok) throw Error("TON Center: " + (reply.error ?? "consulta recusada"));
  return reply.result;
}
export async function treasuryStatus() {
  const address = Address.parseFriendly(TON_TREASURY);
  if (address.isTestOnly || address.address.workChain !== 0) throw Error("Tesouraria inválida");
  const status = await tonCenter<{ state: string; balance: string }>("getAddressInformation", { address: TON_TREASURY });
  return { raw: address.address.toRawString(), destination: TON_TREASURY,
    ready: realTransfersReady(process.env["MUTANT_REAL_TRANSFERS_ENABLED"], status.state), balance: status.balance,
    reason: status.state !== "active" ? "Carteira de recebimento ainda não inicializada. Transferências indisponíveis."
      : realTransfersReady(process.env["MUTANT_REAL_TRANSFERS_ENABLED"], status.state) ? "" : "Transferências reais aguardam validação final e liberação." };
}
export async function requireTreasury() {
  const status = await treasuryStatus();
  if (!status.ready) throw Error(status.reason);
  return status;
}
type RawTx = { data: string; transaction_id: { lt: string; hash: string } };
type ConfirmedAccount = { block_id: { workchain: number; seqno: number }; last_transaction_id: { lt: string } };
export async function reconcileTonOrder(order: TonOrder) {
  if (order.kind === "withdraw" && order.status !== "processing") return;
  const destination = order.kind === "deposit" ? order.treasury : order.address;
  // The account snapshot is anchored in a masterchain block. Do not credit
  // newer transactions merely because they appear in transaction history.
  const account = await tonCenter<ConfirmedAccount>("getAddressInformation", { address: destination });
  if (account.block_id.workchain !== -1 || !Number.isSafeInteger(account.block_id.seqno) ||
      account.block_id.seqno <= 0 || !/^\d+$/.test(account.last_transaction_id.lt)) {
    throw Error("Confirmação da rede TON indisponível");
  }
  const confirmedLt = BigInt(account.last_transaction_id.lt);
  if (confirmedLt === 0n) return;
  let cursor: Record<string, string> = {};
  // Bounded, cursor-based history; never expire an unpaid order on an incomplete scan.
  for (let page = 0; page < 3; page++) {
    const rows = await tonCenter<RawTx[]>("getTransactions", { address: destination, limit: "100", archival: "true", ...cursor });
    for (const row of rows) {
      const tx = loadTransaction(Cell.fromBase64(row.data).beginParse());
      if (!matchesTonPayment(tx, order, confirmedLt)) continue;
      const hash = tx.hash().toString("hex");
      if (tx.hash().toString("base64") !== row.transaction_id.hash || tx.lt.toString() !== row.transaction_id.lt) throw Error("Recibo inconsistente");
      await gardenRpc("ton_finance", { u: order.user_id, op: "settle", req: order.id, v: {
        hash, nano: order.nano, address: order.address, treasury: order.treasury,
        network: "mainnet", comment: "MB:" + order.id,
      } });
      return;
    }
    if (rows.length < 100) return;
    const last = rows.at(-1);
    if (!last) return;
    const lastTx = loadTransaction(Cell.fromBase64(last.data).beginParse());
    if (lastTx.now < Date.parse(order.created_at) / 1000) return;
    if (cursor["lt"] === last.transaction_id.lt) return;
    cursor = { lt: last.transaction_id.lt, hash: last.transaction_id.hash };
  }
}
export async function reconcileTonPayments(user?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let query = supabaseAdmin.from("ton_orders").select("id,user_id,kind,status,address,treasury,nano,created_at")
    .in("status", ["pending", "processing"]).order("created_at").order("id").limit(user ? 2 : 5);
  if (user) query = query.eq("user_id", user);
  const { data, error } = await query;
  if (error) throw Error("Ordens não carregadas");
  for (const row of data ?? []) {
    await reconcileTonOrder({ ...row, kind: row.kind as "deposit" | "withdraw", nano: String(row.nano) });
  }
}
export async function mainnetStatement(user: string, id: string, offset: number): Promise<Statement> {
  const state = await gardenRpc<Statement>("ton_finance", { u: user, op: "state", req: id, v: { offset } });
  try {
    await reconcileTonPayments(user);
  } catch (error) { console.error("TON reconciliation", error); }
  const latest = await gardenRpc<Statement>("ton_finance", { u: user, op: "state", req: id, v: { offset } });
  try {
    const treasury = await treasuryStatus();
    latest.deposit = treasury.ready;
    latest.withdraw = treasury.ready && BigInt(treasury.balance) >= BigInt(latest.ep) * 100000n;
    latest.paymentStatus = treasury.reason;
    if (latest.admin) { latest.admin.treasuryReference = treasury.destination; latest.admin.reserve = treasury.balance; }
  } catch {
    latest.deposit = false; latest.withdraw = false;
    latest.paymentStatus = "Confirmação TON indisponível. Transferências suspensas; tente atualizar.";
  }
  return latest ?? state;
}

export function matchesTonPayment(tx: Transaction, order: TonOrder, confirmedLt: bigint, now = Date.now()) {
  const d = tx.description, msg = tx.inMessage;
  const created = Date.parse(order.created_at) / 1000;
  if (!Number.isFinite(created) || tx.lt > confirmedLt || tx.now < Math.floor(created) || tx.now > now / 1000 ||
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
