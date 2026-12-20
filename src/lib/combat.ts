// Snapshots are authored by the server. The renderer never supplies hits, HP or rewards.
export type Fighter = {
  id: string;
  s: number;
  r: number;
  form: number | null;
  power: number;
  hp: number;
  max: number;
  cool: number;
  toxin: number;
  total: number;
  crits: number;
  skills: number;
  hit: number;
  dot?: number;
  hurt: number;
  heal: number;
  special?: boolean;
  critical?: boolean;
};
export type Battle = {
  id: string;
  index: number;
  round: number;
  state: "active" | "done";
  fighters: Fighter[];
  damage: number;
  xp: number;
  attack?: number;
  phase: number;
  blocked?: boolean;
  clean?: boolean;
  kill?: boolean;
  hit?: number;
  frost: number;
  flame: number;
  venom: number;
};
export const encounters = [
  { name: "Nexor · O Devorador", weak: 1, resist: 0, tint: "#ff7524" },
  { name: "Virex · A Colônia Corrompida", weak: 0, resist: 4, tint: "#c8ff30" },
  { name: "Thal’Gor · A Raiz Primordial", weak: 2, resist: 3, tint: "#ff4033" },
] as const;
export const phaseOf = (hp: number, max: number) =>
  1 + Math.min(2, Math.floor((3 * (max - hp)) / max));
export const attacks = ["Esmagamento Ancestral", "Raízes Corrompidas", "Esporos Tóxicos"];
export const ready = (p: Fighter) => p.hp > 0 && !p.cool;
export function autoSlot(b: Battle) {
  const priority = b.fighters.some((p) => p.toxin || p.hp < p.max * 0.5)
    ? [14, 5, 17, 22, 13]
    : [encounters[b.index]!.weak, 1, 20, 0, 4];
  for (const s of priority) {
    const i = b.fighters.findIndex((p) => p.s === s && ready(p));
    if (i >= 0) return i + 1;
  }
  return b.fighters.findIndex(ready) + 1;
}

// Names correspond to the raid-specific effects in bloom_combat_round.
export function skillLabel(s: number) {
  if ([0, 9, 11].includes(s)) return "Queimadura";
  if ([1, 8, 19, 20, 23].includes(s)) return "Gelo";
  if ([4, 15, 18, 21].includes(s)) return "Veneno";
  if ([3, 10, 16].includes(s)) return "Escudo";
  if ([5, 14, 17].includes(s)) return "Regeneração";
  if ([13, 22].includes(s)) return "Purificação";
  return "Fogo cruzado";
}
