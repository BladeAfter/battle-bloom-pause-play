import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const journeyFn = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        op: z.enum(["read", "hatch", "claim", "enable", "disable"]),
        day: z.number().int().min(1).max(7).optional(),
        species: z.union([z.literal(0), z.literal(5)]).optional(),
        language: z.string().max(8).optional(),
      })
      .strict(),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const meta = context.claims.app_metadata;
    if (!meta?.["telegram_id"] || meta["telegram_is_bot"] === true) return null;
    const { journey } = await import("./journey.server");
    return journey(context.userId, data);
  });

// Diagnostics only. These signals are never consulted for unlocks or credits.
export const milestonesFn = createServerFn({ method: "POST" })
  .validator(
    z
      .array(
        z
          .object({
            event: z.enum(["loaded", "battle", "planted", "stage2"]),
            ms: z.number().int().min(0).max(600000),
          })
          .strict(),
      )
      .min(1)
      .max(4),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const meta = context.claims.app_metadata;
    if (!meta?.["telegram_id"] || meta["telegram_is_bot"] === true) return false;
    const { gardenRpc } = await import("./garden-rpc.server");
    try {
      await gardenRpc("guardian_signal", { u: context.userId, events: data });
      return true;
    } catch (error) {
      if (error instanceof Error && error.cause === "PGRST202") return false;
      throw error;
    }
  });
