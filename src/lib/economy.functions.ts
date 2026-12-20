import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { victoryInputSchema } from "./genetic";
import type { Rewards } from "../../.lovable/imports/mutant-garden/rewards";
const beginInput = victoryInputSchema
  .omit({ actions: true, loss: true })
  .extend({ raid: z.number().int().min(-1).max(9) });
export const rewardFn = createServerFn({ method: "POST" })
  .validator(beginInput.nullable())
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { gardenRpc, scoring } = await import("./garden-rpc.server");
    if (!scoring() || !context.claims.app_metadata?.["telegram_id"]) return null;
    if (!data) {
      const { verifiedBoss } = await import("./rankings.server");
      const state = await gardenRpc<Rewards>("reward_action", { u: context.userId, op: "state", v: {} });
      return verifiedBoss(context.userId, state);
    }
    const { matchId, raid, ...roster } = data;
    await gardenRpc("reward_action", {
      u: context.userId,
      op: "begin",
      v: { matchId, raid, roster },
    });
    return null;
  });
const n = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const changes = z.discriminatedUnion("op", [
  z.object({ op: z.literal("admin"), offset: n }),
  z.object({
    op: z.literal("configure"),
    enabled: z.boolean(),
    rates: z.array(n).length(3),
    daily_limit: n,
    maximum: n,
    minimum_wins: n,
    delay_hours: n,
  }),
  z.object({
    op: z.literal("policy"),
    paused: z.boolean(),
    rate: n,
    unit: n.min(1),
    days: n,
    minimum: n,
    daily: n,
    runs: n,
    cap: n,
    hp: n,
    world: n,
    pools: z.array(n).length(3),
    weights: z.array(n).length(5),
    shares: z.array(n).length(4),
  }),
  z.object({ op: z.enum(["block", "unblock"]), code: z.string().regex(/^[A-Z0-9]{8}$/) }),
  z.object({
    op: z.enum(["review", "approve", "credit", "reject"]),
    id: z.string().uuid(),
    cleared: z.boolean(),
  }),
]);
export type AdminChange = z.infer<typeof changes>;
type Item = {
  id: string;
  code: string;
  from: string;
  level: number;
  amount: number;
  after: string;
  status: string;
};
export type Books = {
  alliance: Extract<AdminChange, { op: "configure" }> & {
    available: number;
    reserved: number;
    distributed: number;
    queue: Item[];
  };
  economy: Extract<AdminChange, { op: "policy" }> & {
    fund: number;
    safety: number;
    development: number;
    reserve: number;
    owed: number;
    active: number;
    paid: number;
    target: number;
    revenue: number;
  };
  approved: boolean;
};
export const booksFn = createServerFn({ method: "POST" })
  .validator(changes)
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }): Promise<Books> => {
    const { gardenRpc, testnet } = await import("./garden-rpc.server");
    if (!testnet()) throw Error("Somente testes");
    const approved = process.env["BLOOM_ALLIANCE_APPROVED"] === "true";
    if (
      !approved &&
      ((data.op === "configure" && data.enabled) ||
        ["approve", "credit", "review"].includes(data.op))
    )
      throw Error("Programa desativado");
    const u = context.userId;
    const alliance = await gardenRpc<Books["alliance"]>("alliance_admin", {
      u,
      op: data.op === "policy" ? "admin" : data.op,
      v: data,
    });
    const economy = await gardenRpc<Books["economy"]>("reward_action", {
      u,
      op: data.op === "policy" ? "configure" : "admin",
      v: data,
    });
    return { alliance, economy, approved };
  });
