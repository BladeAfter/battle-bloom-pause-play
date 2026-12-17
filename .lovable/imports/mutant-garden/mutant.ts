export const categories = [
  "Cabeça",
  "Olhos",
  "Mandíbula",
  "Corpo",
  "Folhas",
  "Raízes",
  "Mutação",
  "Elemento",
  "Ataque",
  "Efeito",
];
export const options = [
  "Carnívora|Flor mutante|Monstruosa|Crânio vegetal|Cristalina|Cogumelo",
  "Flamejantes|Congelados|Elétricos|Venenosos|Demoníacos|Múltiplos|Bioluminescentes",
  "Presas afiadas|Dentes serrilhados|Mandíbula dupla|Boca gigante|Blindada|Presas venenosas",
  "Caule orgânico|Tronco blindado|Cristalino|Espinhos|Fúngico|Corrompido",
  "Flamejantes|Congeladas|Elétricas|Tóxicas|Sombrias|Douradas",
  "Garras|Tentáculos|Cipós|Blindadas|Espinhos|Flamejantes",
  "Sem mutação|Asas vegetais|Chifres|Cristais|Cauda venenosa|Espinhos dorsais|Aura elemental|Pétalas luminosas",
  "Fogo|Gelo|Raio|Veneno|Sombra|Luz",
  "Disparo|Corrente|Explosão",
  "Queimadura|Lentidão|Veneno|Enraizamento",
].map((s) => s.split("|"));
export type Genome = { name: string; parts: number[]; primary: string; secondary: string };
export type Creation = Genome & {
  id: string;
  owner: string;
  rank: number;
  xp: number;
  at: number;
  slot: number;
};
export type Library = { items: Creation[]; unlocks: boolean[]; dna: number };
export const initial: Genome = {
  name: "",
  parts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  primary: "#ff473e",
  secondary: "#91c838",
};
export const pricing = { base: 20, tiers: [2, 5, 10, 25, 30] };
export const sources = [
  "Inicial",
  "Evolua uma planta",
  "Realize uma fusão",
  "Vença um chefe",
  "Descubra uma Astral ou Eterna",
];
export function tier(row: number, n: number) {
  if (row >= 7) return 0;
  if (row === 6) return n === 0 ? 0 : n >= 6 ? 4 : n >= 4 ? 3 : 2;
  return [0, 0, 1, 2, 3, 1, 4][n]!;
}
export function price(row: number, n: number) {
  return row >= 7 || (row === 6 && !n) ? 0 : pricing.tiers[row === 6 ? 4 : tier(row, n)]!;
}
export function code(g: Genome) {
  return "MG1-" + g.parts.join("") + "-" + g.primary.slice(1) + g.secondary.slice(1);
}
export function analyze(g: Genome, xp = 0, rank = 0) {
  const p = g.parts;
  const [head, eyes, jaw, body, leaf, root, extra, element, attack, effect] = p as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const cost = p.reduce((a, n, i) => a + price(i, n), pricing.base);
  const quality = p.reduce((a, n, i) => a + tier(i, n), 0);
  const affinity =
    Number(eyes === element) + Number(leaf === element) + Number(element === [0, 1, 3, 4][effect]);
  const complexity = new Set(p.slice(0, 6)).size;
  const stability = Math.max(
    45,
    Math.min(99, 84 + 5 * affinity - 2 * complexity + (body === 1 ? 5 : 0) - (extra ? 6 : 0)),
  );
  const potential = Math.min(
    100,
    quality * 2 + affinity * 4 + complexity * 3 + Math.floor(stability / 5) + (extra ? 10 : 0),
  );
  const weights = [
    57000 - 210 * potential,
    26000 + 90 * potential,
    12000 + 60 * potential,
    4000 + 40 * potential,
    900 + 16 * potential,
    90 + 4 * potential,
    10,
  ];
  const level = Math.min(10, 1 + Math.floor(xp / 3));
  const hp =
    110 +
    body * 6 +
    root * 4 +
    (body === 1 ? 65 : 0) +
    (extra === 2 ? 22 : 0) +
    level * 4 +
    rank * 4;
  const damage = Math.min(
    54,
    16 +
      head * 2 +
      jaw +
      (jaw === 1 ? 7 : 0) +
      (extra === 5 ? 6 : 0) +
      level +
      rank +
      Math.floor(stability / 25),
  );
  const interval = +(
    1.85 -
    0.035 * eyes -
    0.04 * leaf -
    (extra === 1 ? 0.18 : 0) +
    attack * 0.12
  ).toFixed(2);
  const range = 5 + (head % 3) + Number(eyes === 5) + Number(extra === 7);
  const armor = Math.min(
    32,
    body * 2 + root + Number(body === 1) * 16 + Number(jaw === 4) * 8 + Number(root === 3) * 7,
  );
  const energy = Math.max(
    75,
    Math.ceil(
      (hp / 6 + damage * 2 + range * 3 + attack * 10 + armor - (extra === 3 ? 20 : 0)) / 5,
    ) * 5,
  );
  const potency = 1 + 0.1 * affinity + (extra === 6 ? 0.2 : 0);
  return {
    cost,
    weights,
    hp,
    damage,
    level,
    range,
    interval,
    armor,
    energy,
    element,
    attack,
    effect,
    stability,
    potency,
    dot: (4 + Number(eyes === 0 || jaw === 5 || extra === 4 || root === 5) * 2) * potency,
    slow: (0.23 + Number(leaf === 1 || eyes === 1) * 0.08) * potency,
    chain: (leaf === 2 ? 0.7 : 0.55) * potency,
  };
}
export function drawRank(g: Genome) {
  let x = 0;
  do {
    x = crypto.getRandomValues(new Uint32Array(1))[0]!;
  } while (x >= 4294900000);
  x %= 100000;
  return analyze(g).weights.findIndex((w) => (x -= w) < 0);
}
export function validate(g: Genome, unlocks: boolean[]) {
  if (
    !g.name.trim() ||
    g.name.length > 20 ||
    ![g.primary, g.secondary].every((c) => /^#[0-9a-f]{6}$/i.test(c)) ||
    g.parts.length !== options.length ||
    g.parts.some((n, i) => !Number.isInteger(n) || !options[i]?.[n] || !unlocks[tier(i, n)])
  )
    throw Error("Nome ou genes indisponíveis");
}
export function describe(g: Genome) {
  return g.parts
    .slice(7)
    .map((n, i) => options[7 + i]![n])
    .join(" · ");
}
