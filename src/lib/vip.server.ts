import { gardenRpc, testnet } from "./garden-rpc.server";
import { automaticAction, vipProgress } from "./vip";
import type { World } from "./exploration.functions";

export async function readVip(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db: import("@supabase/supabase-js").SupabaseClient = supabaseAdmin;
  const gram = testnet();
  let total = 0n;
  for (let offset = 0; ; offset += 500) {
    const query = gram
      ? db
          .from("money_orders")
          .select("id,value:units::text")
          .eq("owner", userId)
          .is("master", null)
          .gt("gram_unit", 0)
      : db.from("ton_orders").select("id,value:nano::text").eq("user_id", userId);
    const { data, error } = await query
      .eq("kind", "deposit")
      .eq("status", "confirmed")
      .order("id")
      .range(offset, offset + 499);
    if (error || !data) throw Error("VIP unavailable");
    for (const row of data) total += BigInt(row.value);
    if (data.length < 500) break;
  }
  return vipProgress(total, gram ? "GRAM" : "TON");
}

// Settle elapsed time through the same locked RPC as manual collection.
// No extra cycles or rewards, even with simultaneous logins.
export async function syncVipPatrol(u: string, vip: Awaited<ReturnType<typeof readVip>>) {
  if (!vip.level) return;
  const run = (op: string) =>
    gardenRpc<World>("bloom_explore", { u, op, req: crypto.randomUUID(), v: {} });
  const action = automaticAction(vip.level, (await run("read")).patrol);
  if (action) await run(action);
}
