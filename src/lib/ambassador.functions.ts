import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { MissionState } from "../../.lovable/imports/mutant-garden/missions";
export type MissionAdmin = {
  dna: number;
  today: number;
  total: number;
  used: number;
  players: number;
};
async function missionRpc<T>(args: Record<string, unknown>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rpc = supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as (
    key: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: T; error: unknown }>;
  const { data, error } = await rpc("ambassador", args);
  if (error) throw Error("Verificação indisponível");
  return data;
}
export const ambassadorFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      op: z.enum(["verify", "claim"]),
      init: z.string().max(16384),
    }),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const tg = String(context.claims.app_metadata?.["telegram_id"] ?? "");
    if (!/^\d{1,16}$/.test(tg)) throw Error("Telegram necessário");
    const args = { u: context.userId, tg, nonce: crypto.randomUUID(), price: null };
    await missionRpc({ ...args, op: "begin", verdict: null });
    const { verifyAmbassador } = await import("./ambassador.server");
    return missionRpc<MissionState>({
      ...args,
      op: data.op,
      verdict: await verifyAmbassador(data.init, tg),
    });
  });
export const missionAdminFn = createServerFn({ method: "POST" })
  .validator(z.object({ price: z.number().int().min(1).max(20).nullable() }))
  .middleware([requireSupabaseAuth])
  .handler(({ context, data }) =>
    missionRpc<MissionAdmin>({
      u: context.userId,
      tg: null,
      nonce: null,
      op: data.price === null ? "admin" : "configure",
      price: data.price,
      verdict: null,
    }),
  );
