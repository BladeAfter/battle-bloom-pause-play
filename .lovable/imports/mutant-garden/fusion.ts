import { rarities } from "./genetics.ts";
export const fee = 3,
  incubationMs = 3600;
export const recipes = [
  { a: 0, b: 6, kind: 6, weights: [88, 10, 2] },
  { a: 0, b: 1, kind: 20, weights: [84, 14, 2] },
  { a: 2, b: 18, kind: 21, weights: [90, 9, 1] },
];
export type Finding = {
  a: number;
  b: number;
  kind: number;
  base: number;
  rank: number;
  at: number;
};
export function pairing(x: number, y: number, ranks: readonly number[]) {
  const recipe = recipes.find((r) => r.a === Math.min(x, y) && r.b === Math.max(x, y));
  if (!recipe) return;
  const { a, b, kind, weights } = recipe;
  const base = Math.max(ranks[a] ?? 0, ranks[b] ?? 0);
  if (!Number.isInteger(base) || base < 0 || base >= rarities.length) return;
  const odds = rarities.map(() => 0 as number);
  weights.forEach((w, i) => (odds[Math.min(base + i, odds.length - 1)]! += w));
  return { a, b, kind, base, odds };
}
export type Pair = NonNullable<ReturnType<typeof pairing>>;
export function resolve(pair: Pair, roll: number, at: number): Finding {
  const { a, b, kind, base, odds } = pair;
  if (!(roll >= 0 && roll < 1)) throw Error("Sorteio inválido");
  let sum = 0;
  const rank = odds.findIndex((w) => (sum += w) > roll * 100);
  return { a, b, kind, base, rank, at };
}
export function form(f: Finding) {
  const gain = f.rank - f.base;
  return f.kind === 6 ? gain : f.kind === 20 ? (gain ? 4 : 3) : gain ? 5 : -1;
}
export function title(f: Finding) {
  return f.kind === 6
    ? ["Presa de Carvão", "Presa Dupla", "Quimera Instável"][form(f)]!
    : f.kind === 20
      ? f.rank > f.base
        ? "Dragão de Vapor"
        : "Vapor"
      : f.rank > f.base
        ? "Espinho de Plasma"
        : "Plasma";
}
