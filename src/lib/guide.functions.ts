import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { eventSchema } from "./guide";
export const guideFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(eventSchema)
  .handler(async ({ context, data }) => {
    const { guardianState } = await import("./guide.server");
    const state = await guardianState(context.userId, false, data);
    if (data.op !== "context" && (state.finished || state.skipped || state.paused)) {
      const { error } = await context.supabase.rpc("welcome_guardians" as never);
      if (error) throw Error("Guide sync");
    }
    return state;
  });
export const readGuideFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { guardianState } = await import("./guide.server");
    return guardianState(context.userId, false, undefined, true);
  });
