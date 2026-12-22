import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { gardenRpc } from "./garden-rpc.server";
import { growthTime, type Journey, type JourneyCommand } from "./journey";
export async function journey(uid: string, action: JourneyCommand): Promise<Journey | null> {
  const canNotify = !!(
    process.env["BLOOM_REMINDER_KEY"] &&
    process.env["LOVABLE_API_KEY"] &&
    process.env["TELEGRAM_API_KEY"]
  );
  if (action.op === "enable" && !canNotify) throw Error("Reminder service unavailable");
  try {
    const state = await gardenRpc<Journey | null>("guardian_journey", {
      u: uid,
      op: action.op,
      day_no: action.day ?? 0,
      lang: action.language ?? "en",
      chosen: action.species ?? null,
    });
    return state && { ...state, available: true, canNotify };
  } catch (error) {
    if (
      !(error instanceof Error && error.cause === "PGRST202") ||
      !["read", "hatch"].includes(action.op)
    )
      throw error;
  }
  // During rollout only the non-economic companion can be unlocked. It uses the
  // same first confirmed victory and server-side entitlement on every device.
  const [{ data: win, error }, { data: profile }, user] = await Promise.all([
    supabaseAdmin
      .from("verified_matches")
      .select("created_at")
      .eq("user_id", uid)
      .eq("stage", 0)
      .order("created_at")
      .limit(1)
      .maybeSingle(),
    supabaseAdmin.from("profiles").select("starter_journey").eq("user_id", uid).single(),
    supabaseAdmin.auth.admin.getUserById(uid),
  ]);
  if (error || user.error || !profile?.starter_journey || !win) return null;
  const won = Date.parse(win.created_at),
    now = Date.now();
  let hatched = user.data.user.app_metadata["bloom_scout"] === true;
  if (action.op === "hatch" && !hatched) {
    if (!Number.isFinite(won) || now < won + growthTime) throw Error("Growing");
    const result = await supabaseAdmin.auth.admin.updateUserById(uid, {
      app_metadata: { bloom_scout: true },
    });
    if (result.error) throw result.error;
    hatched = true;
  }
  return {
    now,
    won,
    available: false,
    canNotify: false,
    reminders: false,
    claimed: [],
    done: [],
    unlocked: 0,
    scout: hatched ? [1, 2, 4][parseInt(uid.slice(0, 2), 16) % 3]! : null,
  };
}
