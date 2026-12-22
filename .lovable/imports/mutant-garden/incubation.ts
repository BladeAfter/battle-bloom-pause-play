import { t } from "./language";
import { growthTime, type Journey } from "../../../src/lib/journey";

// Server time at receipt plus monotonic elapsed time. Only the server can hatch.
export type Season = Journey & { received: number };
export function remaining(s: Season) {
  return Math.max(0, s.won + growthTime - s.now - (performance.now() - s.received));
}
export function timer(ms: number) {
  if (!ms) return t("Pronta");
  const min = Math.ceil(ms / 60000);
  return Math.floor(min / 60) + "h " + String(min % 60).padStart(2, "0") + "m";
}
