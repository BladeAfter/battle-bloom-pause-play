import type { Game } from "./game.ts";
import { applyStatus, HZ } from "./status-effects.ts";
import type { plantStats } from "./genetics.ts";
type Plant = Game["p"][number];
type Enemy = Game["e"][number];
type Stats = ReturnType<typeof plantStats>;
type Point = { x: number; y: number };
export type Field = Point & {
  kind: "fire" | "ice" | "arcane" | "gravity";
  until: number;
  next: number;
  radius: number;
  power: number;
};
const near = (a: Point, b: Point, d: number) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= d * d;
export function burst(g: Game, kind: Game["bursts"][number]["kind"], from: Point, to = from) {
  if (g.bursts.length < 128)
    g.bursts.push({ kind, x: from.x, y: from.y, dx: to.x - from.x, dy: to.y - from.y, at: g.step });
}
export function roll(g: Game, chance: number) {
  g.randomState = (Math.imul(g.randomState, 1664525) + 1013904223) >>> 0;
  return g.randomState / 4294967296 < chance;
}
function field(g: Game, p: Point, kind: Field["kind"], power: number, radius = 1.25) {
  const prev = g.fields.find((f) => f.kind === kind && near(f, p, 0.65));
  if (prev) {
    prev.until = g.step + 60;
    prev.power = Math.max(prev.power, power);
    prev.radius = Math.max(prev.radius, radius);
    return;
  }
  if (g.fields.length < 40)
    g.fields.push({ x: p.x, y: p.y, kind, power, radius, until: g.step + 60, next: g.step + 10 });
}
export function fields(g: Game, hit: Hit) {
  for (let j = g.fields.length - 1; j >= 0; j--) {
    const f = g.fields[j]!;
    if (g.step >= f.next) {
      f.next += 10;
      for (const e of g.e)
        if (e.h > 0 && near(f, e, f.radius)) {
          if (f.kind === "ice") applyStatus(e.effects, g.step, "slow", 1, 0.4);
          if (f.kind === "gravity") {
            const next = e.x + (f.x - e.x) * 0.29;
            // A vortex cannot drag a target through a living wall.
            const wall = g.p.find((p) => p.y === e.y && p.i === 3 && p.h > 0 && p.x <= e.x && p.x > next);
            e.x = wall ? wall.x : next;
          }
          if (f.power) hit(e, f.power);
        }
    }
    if (g.step >= f.until) g.fields.splice(j, 1);
  }
}
type Hit = (enemy: Enemy, amount: number) => void;
export function damagePlant(p: Plant, damage: number) {
  damage*=1-(p.armor??0)/100;
  const absorbed = Math.min(p.barrier ?? 0, damage);
  p.barrier = (p.barrier ?? 0) - absorbed;
  p.h -= damage - absorbed;
}
export function pulse(g: Game, p: Plant, s: Stats, hit: Hit) {
  const r = s.rank,
    i = p.i;
  if (r < 4) return;
  const ultimate = (i === 1 || i === 2) && r === 6 && g.step >= (p.ultimateAt ?? p.pulseAt ?? 0);
  if (!ultimate && g.step < (p.pulseAt ?? 0)) return;
  const boost = s.damage;
  if (i === 3) {
    p.pulseAt = g.step + 6 * HZ;
    for (const e of g.e) if (near(p, e, 1.55)) e.root = Math.max(e.root, g.t + 1.5);
    if (r >= 5)
      for (const q of g.p)
        if (q !== p && q.h > 0 && near(p, q, r === 6 ? 2 : 1.45)) {
          q.barrier = Math.max(q.barrier ?? 0, r === 6 ? 60 : 35);
          if (r === 6) q.h = Math.min(q.m, q.h + 30);
        }
    if (r === 6) p.h = Math.min(p.m, p.h + 30);
    burst(g, "earth", p);
  } else if (i === 5) {
    p.pulseAt = g.step + 15 * HZ;
    g.power = Math.min(999, g.power + (r === 6 ? 75 : 20));
    burst(g, "gold", p);
    if (r >= 5)
      for (const q of g.p)
        if (q !== p && near(p, q, 2)) {
          if (q.i === 5 || q.i === 17) q.radiance = g.step + 10 * HZ;
          if (r === 6) q.vigor = g.step + 8 * HZ;
        }
  } else if (g.e.length) {
    if ((i === 1 || i === 2) && r >= 5) {
      p.pulseAt = g.step + 10 * HZ;
      const global = ultimate;
      if (global) p.ultimateAt = g.step + 18 * HZ;
      for (const e of g.e)
        if (global || Math.abs(e.y - p.y) <= 1) {
          if (i === 1) {
            applyStatus(e.effects, g.step, "freeze", global ? 2 : 1);
            applyStatus(e.effects, g.step, "slow", 4, 0.4);
          } else {
            applyStatus(e.effects, g.step, "stun", global ? 1 : 0.5);
            hit(e, (global ? 40 : 15) * boost);
          }
          burst(g, i === 1 ? "ice" : "storm", e);
        }
    } else if (r === 6 && (i === 0 || i === 7)) {
      p.pulseAt = g.step + 15 * HZ;
      if (i === 0)
        for (const e of g.e) {
          hit(e, 32 * boost);
          applyStatus(e.effects, g.step, "burn", 6, 5 * boost);
          burst(g, "meteor", e);
        }
      else {
        const a = g.e.reduce((a, b) => (a.x < b.x ? a : b));
        field(g, a, "gravity", 15 * boost, 2.6);
        burst(g, "arcane", a);
      }
    }
  }
}
export function impact(g: Game, i: number, a: Enemy, s: Stats, hit: Hit, special: boolean) {
  const r = s.rank;
  if (r < 2) return;
  if (i === 0) {
    for (const e of g.e)
      if (e !== a && near(a, e, 1.4)) {
        applyStatus(e.effects, g.step, "burn", 6, 5 * s.damage);
        if (r >= 3 && special) hit(e, 10 * s.damage);
      }
    if (r >= 3 && special) burst(g, "fire", a);
    if (r >= 4 && special) field(g, a, "fire", 4 * s.damage);
  } else if (i === 1 && r >= 3) {
    for (const e of g.e)
      if (e !== a && near(a, e, 1.5)) applyStatus(e.effects, g.step, "slow", Math.min(8, 4 * s.duration), 0.4);
    if (r >= 4) field(g, a, "ice", 0);
  } else if (i === 2 && r >= 4) {
    for (const e of g.e)
      if (e !== a && near(a, e, 1.45)) {
        hit(e, 9 * s.damage);
        burst(g, "electric", a, e);
      }
  } else if (i === 7) {
    if (r >= 3) {
      let n = 0;
      for (const e of g.e)
        if (e !== a && near(a, e, 1.9) && n++ < 2) {
          burst(g, "arcane", e);
          for (const q of g.e) if (near(e, q, 0.8)) hit(q, 10 * s.damage);
        }
    }
    if (r >= 4) field(g, a, "arcane", 5 * s.damage);
    if (r >= 5) field(g, a, "gravity", 3 * s.damage, 1.7);
  }
}
