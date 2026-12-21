import { initialGuide, transition, topics, path, type GuideEvent, type Guide } from "./guide";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { act, start, tick } from "../../.lovable/imports/mutant-garden/game";

// Validate the deterministic training lane independently of the player's inventory.
export function verifyPractice(event: string) {
  const g = start([0, 5], 0, { starterJourney: true, growth: [], rarity: [], implant: [] });
  act(g, 5, 0, 2);
  if (g.p[0]?.i !== 5) throw Error("Lotus");
  if (event === "root") return;
  act(g, 0, 2, 2);
  if (g.p[1]?.i !== 0) throw Error("Ember");
  if (event !== "defend") return;
  while (g.step < 248) tick(g);
  const enemy = g.e.find((e) => e.y === 2);
  if (!enemy) throw Error("Training lane");
  const hp = enemy.h;
  act(g, -1, 6, 2);
  if (enemy.h >= hp || g.pulseRow !== 2) throw Error("Pulse");
}

// Separate keys keep concurrent contextual visits from overwriting a checkpoint.
// The permanent insignia is a boolean entitlement, never a ledger transfer.
export async function guardianState(
  uid: string,
  newcomer: boolean,
  action?: GuideEvent,
  readOnly = false,
) {
  const auth = supabaseAdmin.auth.admin;
  const { data, error } = await auth.getUserById(uid);
  if (error || !data.user) throw Error("Guide unavailable");
  const meta = data.user.app_metadata;
  const stored = meta["guardian_v1"] as Guide | undefined;
  const before = stored ? { ...stored } : initialGuide(newcomer);
  // If a stale pause from a second device landed last, recover acknowledged steps.
  while (before.at < path.length) {
    const stamp = meta["ly_step_" + before.at];
    if (typeof stamp !== "number") break;
    before.done = [...before.done, path[before.at]![0]];
    before.times = [...before.times, stamp];
    before.at++;
  }
  before.seen = topics.filter(
    (topic) => meta["ly_" + topic] === true || before.seen.includes(topic),
  );
  if (meta["ly_graduate"] === true || before.at === path.length)
    before.finished = before.claimed = true;
  const next = action ? transition(before, action, Date.now()) : before;
  if (!readOnly && (!stored || next !== before)) {
    if (action?.op === "step" && ["root", "ignite", "defend"].includes(action.event))
      verifyPractice(action.event);
    const checkpoint =
      action?.op === "step" ? { ["ly_step_" + action.at]: next.times[action.at] } : {};
    const patch =
      action?.op === "context"
        ? { ["ly_" + action.topic]: true }
        : { ...checkpoint, guardian_v1: next, ...(next.claimed ? { ly_graduate: true } : {}) };
    const saved = await auth.updateUserById(uid, { app_metadata: patch });
    if (saved.error) throw Error("Guide unavailable");
  }
  return next;
}
