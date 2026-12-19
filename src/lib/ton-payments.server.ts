import { Address, Cell } from "@ton/core";
import { gardenRpc } from "./garden-rpc.server";
import { TON_TREASURY, matchesTonDeposit, type TonTransfer } from "./ton-payments";

export const depositsOpen = () => process.env["MUTANT_TON_DEPOSITS"] !== "off";
export const treasuryRaw = () => Address.parse(TON_TREASURY).toRawString();

function comment(body?: string | null) {
  if (!body) return null;
  try {
    const slice = Cell.fromBase64(body).beginParse();
    return slice.loadUint(32) === 0 ? slice.loadStringTail() : null;
  } catch {
    return null;
  }
}
type Row = TonTransfer & { in_msg?: (TonTransfer["in_msg"] & { message_content?: { body?: string | null } | null }) | null };
async function received(since: number) {
  const url = new URL("https://toncenter.com/api/v3/transactions");
  url.searchParams.set("account", TON_TREASURY);
  url.searchParams.set("start_utime", String(since));
  url.searchParams.set("limit", "200");
  url.searchParams.set("sort", "desc");
  const key = process.env["TONCENTER_API_KEY"];
  const response = await fetch(url, { headers: key ? { "X-API-Key": key } : {}, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Error("TON lookup failed [" + response.status + "]: " + (await response.text()).slice(0, 200));
  return ((await response.json()) as { transactions?: Row[] }).transactions ?? [];
}
// Credits the signed-in player's unpaid orders that the TON mainnet has finalized. Safe to repeat.
export async function reconcileDeposits(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: orders, error } = await supabaseAdmin
    .from("ton_orders")
    .select("id, nano, address, treasury, created_at")
    .eq("user_id", userId)
    .eq("kind", "deposit")
    .eq("status", "pending")
    .gt("created_at", new Date(Date.now() - 86400000).toISOString())
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) throw Error("Orders unavailable");
  if (!orders?.length) return 0;
  const since = Math.floor(Math.min(...orders.map((o) => Date.parse(o.created_at))) / 1000) - 60;
  const rows = await received(since);
  let credited = 0;
  for (const o of orders) {
    const order = { id: o.id, nano: String(o.nano), address: o.address, treasury: o.treasury };
    const tx = rows.find((row) => matchesTonDeposit(row, comment(row.in_msg?.message_content?.body), order));
    if (!tx?.hash) continue;
    await gardenRpc("ton_finance", {
      u: userId, op: "settle", req: o.id,
      v: { hash: Buffer.from(tx.hash, "base64").toString("hex"), nano: order.nano, address: order.address,
        treasury: order.treasury, network: "mainnet", comment: "MB:" + o.id },
    });
    credited++;
  }
  return credited;
}
