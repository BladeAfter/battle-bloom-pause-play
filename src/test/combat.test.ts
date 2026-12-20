import { expect, it } from "vitest";
import { autoSlot, phaseOf, type Battle } from "../lib/combat";
it("mantém as fases em sincronia com a vida global", () => {
  expect([50000, 33334, 33333, 16667, 16666, 0].map((hp) => phaseOf(hp, 50000))).toEqual([
    1, 1, 2, 2, 3, 3,
  ]);
});
it("prioriza a fraqueza do chefe, a cura e as recargas válidas", () => {
  const b = {
    index: 2,
    fighters: [0, 2, 14].map((s) => ({ s, hp: 100, max: 100, cool: 0, toxin: 0 })),
  } as Battle;
  expect(autoSlot(b)).toBe(2);
  b.fighters[0]!.toxin = 1;
  expect(autoSlot(b)).toBe(3);
  b.fighters[2]!.cool = 2;
  b.fighters[1]!.hp = 0;
  expect(autoSlot(b)).toBe(1);
  b.fighters[0]!.cool = 1;
  expect(autoSlot(b)).toBe(0);
});
