import { expect, it } from "vitest";
import { flowerDailyEP } from "../lib/flower-mining";
import { rarities } from "../../.lovable/imports/mutant-garden/genetics";

it("maps daily EP to the matching flower tiers independently from draw chances", () => {
  expect(rarities.map((r) => Reflect.get(flowerDailyEP, r.name))).toEqual([
    80, 100, 125, 200, 250, 400, 400,
  ]);
});
import { drawWeights } from "../lib/flower-mining";
it("preserves cloud odds down to the last basis point", () => {
  const weights = [5000, 2800, 1400, 600, 170, 29, 1];
  expect(drawWeights(undefined, [50, 28, 14, 6, 1.7, 0.29, 0.01])).toEqual(weights);
  expect(drawWeights(weights)).toEqual(weights);
  expect(drawWeights(undefined, [50, 28, 14, 6, 1.7, 0.29, 0])).toBeUndefined();
});
