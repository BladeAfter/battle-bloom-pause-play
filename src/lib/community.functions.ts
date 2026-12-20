import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const communityFn = createServerFn({ method: "POST" })
  .inputValidator(z.enum(["state", "claim"]))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const tg = String(context.claims.app_metadata?.["telegram_id"] ?? "");
    if (!/^\d{1,16}$/.test(tg)) throw Error("Telegram necessário");
    const { communityMission } = await import("./community.server");
    return communityMission(context.userId, tg, data);
  });
