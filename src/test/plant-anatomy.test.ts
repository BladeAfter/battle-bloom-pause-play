import { describe, expect, it } from "vitest";
import { anatomySignature, renderPlant, speciesTrait } from "../../.lovable/imports/mutant-garden/plant-anatomy.ts";
import { seeds } from "../../.lovable/imports/mutant-garden/game.ts";

function parts(species: number, t: number, kick: number, growth: number, rank: number) {
  const list: { kind: number; at: number[] }[] = [];
  renderPlant(species, t, kick, growth, rank, (_color, kind, matrix) => list.push({ kind, at: [...matrix.elements] }));
  return list;
}

describe("anatomia individual das espécies", () => {
  it("produz uma assinatura de geometria diferente para cada uma das 22 espécies", () => {
    const signatures = seeds.map((_, species) => anatomySignature(species));
    expect(new Set(signatures).size).toBe(22);
  });

  it("usa a estrutura corporal característica de cada espécie", () => {
    for (let species = 0; species < seeds.length; species++) {
      const kinds = new Set(parts(species, 0, 0, 0, 0).map((part) => part.kind));
      expect(kinds.has(speciesTrait[species]!), `${seeds[species]![1]} deve ter sua geometria característica`).toBe(true);
    }
  });

  it("move cada espécie e acrescenta anatomia durante a evolução", () => {
    for (let species = 0; species < seeds.length; species++) {
      const base = parts(species, 0, 0, 0, 0);
      expect(parts(species, 1, 0.1, 0, 0), `${seeds[species]![1]} deve ter animação própria`).not.toEqual(base);
      expect(parts(species, 0, 0, 4, 6).length, `${seeds[species]![1]} deve ganhar estruturas`).toBeGreaterThan(base.length);
    }
  });
});
