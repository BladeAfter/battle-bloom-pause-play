import { createHash } from "node:crypto";
import type { Game, ReplayMeter } from "../../.lovable/imports/mutant-garden/game.ts";
import { geneticPower, unit } from "../../.lovable/imports/mutant-garden/rewards.ts";
import { elements } from "../../.lovable/imports/mutant-garden/genetics.ts";

// Record effective server actions, not the number of pointer events sent by the device.
export function measure(g: Game) {
  let placed = 0,
    energy = 0,
    damage = 0,
    alphaDamage = 0,
    alphaHp = 0;
  const actions: string[] = [],
    slots = new Set<number>(),
    used = new Set<string>();
  const meter: ReplayMeter = {
    damageFromWall: 0,
    hits: 0,
    casts: 0,
    defeated(e) {
      const dealt = e.m + e.shieldMax - Math.max(0, e.h) - e.shield;
      damage += dealt;
      if (e.k >= 9) {
        alphaDamage += dealt;
        alphaHp += e.m + e.shieldMax;
      }
    },
  };
  return {
    meter,
    action(
      i: number,
      x: number,
      y: number,
      previousPower: number,
      previousPulse: number,
      previousCount: number,
    ) {
      if (g.p.length === previousCount && previousPulse === g.pulse) return;
      if (i >= 0) {
        energy += previousPower - g.power;
        placed++;
        used.add(i === 24 ? "mutant" : elements[i]!);
      }
      if (i === -1) {
        meter.casts++;
        if (g.e.some((e) => e.y === y && e.h > 0)) meter.hits++;
      }
      slots.add(Math.floor(g.step / 200));
      actions.push([g.step, i, i === -1 ? 0 : x, y].join(":"));
    },
    finish(weights?: number[]) {
      for (const e of g.e) meter.defeated(e);
      const dealt = Math.max(0, Math.floor(damage - meter.damageFromWall));
      const boss = Math.max(0, Math.floor(alphaDamage - meter.damageFromWall));
      const survived = unit(g.p.length / Math.max(1, placed));
      const participation = unit(slots.size / Math.max(4, Math.ceil(g.step / 400)));
      const efficiency = unit(meter.hits / Math.max(1, meter.casts));
      const performance = (survived + participation + efficiency) / 3;
      const gp = geneticPower(g, performance, weights);
      const difficulty = unit(g.config.enemyScale / 4.2 + 0.15 * Number(g.config.alpha));
      const effective =
        placed >= 3 && slots.size >= 2 && energy >= 100 && dealt > 0 && meter.hits > 0;
      const victory = g.base.hp > 0 && g.end === "Jardim protegido";
      const base = Math.floor(
        10000 *
          (0.16 * difficulty +
            (0.19 * gp) / 10000 +
            0.15 * unit(dealt / (g.config.enemyCount * 300)) +
            0.1 * survived +
            0.14 * participation +
            0.14 * efficiency +
            0.12 * unit(energy / 1200)),
      );
      const bonus = effective && victory && performance >= 0.8 ? Math.floor(base * 0.05) : 0;
      const score = effective && victory ? base + bonus : 0;
      const contribution =
        effective && boss > 0
          ? Math.floor(
              10000 *
                (0.5 * unit(boss / Math.max(1, alphaHp)) +
                  0.2 * participation +
                  0.15 * survived +
                  0.15 * efficiency),
            )
          : 0;
      return {
        score,
        contribution,
        gp,
        bonus,
        energy,
        damage: dealt,
        boss,
        participation: Math.round(10000 * participation),
        survival: Math.round(10000 * survived),
        efficiency: Math.round(10000 * efficiency),
        event: score > 0 && used.size >= 3 && g.base.hp === g.base.maxHp,
        fingerprint: createHash("sha256")
          .update([g.stage, g.raid, ...actions].join("|"))
          .digest("hex"),
      };
    },
  };
}
