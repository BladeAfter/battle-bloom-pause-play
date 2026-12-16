// Timers use the same 20 Hz clock as the authoritative victory replay.
export const HZ = 20;
export type StatusEffects = {
  burn?: { until: number; next: number; damage: number };
  slow?: { until: number; reduction: number };
  freeze?: { until: number };
  stun?: { until: number };
};
export function applyStatus(
  s: StatusEffects,
  step: number,
  kind: keyof StatusEffects,
  seconds: number,
  strength = 0,
) {
  const until = Math.max(s[kind]?.until ?? 0, step + Math.round(seconds * HZ));
  if (kind === "burn") {
    s.burn = { until, next: s.burn?.next ?? step + HZ, damage: strength };
  } else if (kind === "slow") {
    s.slow = { until, reduction: Math.min(1, Math.max(0, strength)) };
  } else s[kind] = { until };
}
export function advanceStatus(s: StatusEffects, step: number) {
  let damage = 0;
  if (s.burn) {
    if (step >= s.burn.next) {
      damage = s.burn.damage;
      s.burn.next += HZ;
    }
    if (step >= s.burn.until) delete s.burn;
  }
  if (s.slow && step >= s.slow.until) delete s.slow;
  if (s.freeze && step >= s.freeze.until) delete s.freeze;
  if (s.stun && step >= s.stun.until) delete s.stun;
  return damage;
}
