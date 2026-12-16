import { describe, expect, it } from "vitest";
import { anatomySignature, renderPlant } from "../../.lovable/imports/mutant-garden/plant-anatomy.ts";
import { seeds } from "../../.lovable/imports/mutant-garden/game.ts";

describe("anatomia individual das espécies", () => {
  it("produz uma assinatura de geometria diferente para cada uma das 22 espécies", () => {
    const signatures = seeds.map((_, species) => anatomySignature(species));
    expect(new Set(signatures).size).toBe(22);
  });

  it("usa as estruturas corporais específicas dos conceitos aprovados", () => {
    const expected = new Map([
      [0, 14], [1, 6], [2, 16], [3, 17], [4, 7], [5, 10],
      [6, 8], [7, 13], [8, 9], [9, 9], [10, 6], [11, 15],
      [12, 11], [13, 16], [14, 15], [15, 16], [16, 2], [17, 12],
      [18, 18], [19, 10], [20, 11], [21, 10],
    ]);
    for (const [species, kind] of expected) {
      const kinds = new Set<number>();
      renderPlant(species, 0, 0, 0, 0, (...part) => kinds.add(part[8] ?? 0));
      expect(kinds.has(kind), `${seeds[species]![1]} deve ter sua geometria característica`).toBe(true);
    }
  });

  it("move cada espécie e acrescenta anatomia durante a evolução", () => {
    for (let species = 0; species < seeds.length; species++) {
      const atRest: unknown[] = [];
      const later: unknown[] = [];
      const base: unknown[] = [];
      const ascended: unknown[] = [];
      renderPlant(species, 0, 0, 0, 0, (...part) => atRest.push(part));
      renderPlant(species, 1, 0.1, 0, 0, (...part) => later.push(part));
      renderPlant(species, 0, 0, 0, 0, (...part) => base.push(part));
      renderPlant(species, 0, 0, 4, 6, (...part) => ascended.push(part));
      expect(later, `${seeds[species]![1]} deve ter animação própria`).not.toEqual(atRest);
      expect(ascended.length, `${seeds[species]![1]} deve ganhar estruturas`).toBeGreaterThan(base.length);
    }
  });
});
