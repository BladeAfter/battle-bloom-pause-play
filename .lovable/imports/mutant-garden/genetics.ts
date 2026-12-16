export const geneticStages = [
  "Germinação",
  "Desenvolvimento",
  "Adaptação",
  "Metamorfose",
  "Ascensão Genética",
];
export const rarities = [
  { name: "Natural", color: "#aeb8b4" },
  { name: "Híbrida", color: "#69db78" },
  { name: "Evoluída", color: "#62bfff" },
  { name: "Mutante", color: "#bc78ff" },
  { name: "Primordial", color: "#ffd35c" },
  { name: "Ômega", color: "#ff625c" },
  { name: "Singularidade", color: "#ff7de9" },
];
export type GeneticSnapshot = { growth: number[]; rarity: number[]; implant: number[] };
export const emptyGenetics = (): GeneticSnapshot => ({ growth: [], rarity: [], implant: [] });
export function level(snapshot: GeneticSnapshot, species: number) {
  return Math.max(0, Math.min(4, Math.floor(snapshot.growth[species] ?? 0)));
}
export function rarity(snapshot: GeneticSnapshot, species: number) {
  return Math.max(0, Math.min(6, Math.floor(snapshot.rarity[species] ?? 0)));
}
export function plantStats(snapshot: GeneticSnapshot, species: number, hp: number, interval: number) {
  const growth = level(snapshot, species);
  const rank = rarity(snapshot, species);
  const implant = Math.max(0, Math.min(3, snapshot.implant[species] ?? 0));
  return {
    hp: Math.round(hp * (1 + growth * 0.18 + rank * 0.025 + implant * 0.04)),
    interval: interval * Math.max(0.72, 1 - growth * 0.055),
    damage: 1 + growth * 0.14 + rank * 0.03 + implant * 0.04,
    ability: 1 + growth * 0.16,
  };
}
