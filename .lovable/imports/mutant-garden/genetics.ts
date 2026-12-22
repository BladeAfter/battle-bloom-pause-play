export const geneticStages = ["Germinação", "Desenvolvimento", "Adaptação", "Metamorfose", "Ascensão Genética"];
export type GeneticSnapshot = { starterJourney?:boolean; firstDefense?:boolean; mutant?:import("./mutant.ts").Creation; forms?:number[]; growth: number[]; rarity: number[]; implant: number[] };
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
  const factor = rarities[rank]!.factor,
    role = plantRole(species);
  const duration = role === "Controle" ? factor : 1;
  return {
    hp: Math.round(hp * (1 + growth * 0.18 + implant * 0.04) * (role === "Defesa" ? factor : 1)),
    interval: interval * Math.max(0.72, 1 - growth * 0.055) * (species === 5 && rank >= 3 ? 0.8 : 1),
    damage: (1 + growth * 0.14 + implant * 0.04) * (role === "Ataque" ? factor : 1),
    ability: (1 + growth * 0.16) * (role === "Produção" || role === "Suporte" ? factor : duration),
    duration,
    factor,
    rank,
    role,
  };
}
export const rarities = [
  { name: "Silvestre", color: "#A3A69B", chance: 50, factor: 1 },
  { name: "Desperta", color: "#60C965", chance: 25, factor: 1.1 },
  { name: "Vibrante", color: "#26BCE5", chance: 14, factor: 1.2 },
  { name: "Ancestral", color: "#AA65E8", chance: 7, factor: 1.35 },
  { name: "Primordial", color: "#ECA52C", chance: 3, factor: 1.5 },
  { name: "Astral", color: "#F05B91", chance: 0.9, factor: 1.75 },
  { name: "Eterna", color: "#46DCCF", chance: 0.1, factor: 2 },
] as const;
export const elements = [
  "Fogo",
  "Gelo",
  "Eletricidade",
  "Terra",
  "Veneno",
  "Luz",
  "Natureza",
  "Arcano",
  "Sombra",
  "Fogo",
  "Cristal",
  "Fogo",
  "Eletricidade",
  "Espírito",
  "Vida",
  "Ácido",
  "Terra",
  "Luz",
  "Veneno",
  "Gravidade",
  "Gelo",
  "Plasma",
  "Natureza","Lunar",
];
export function plantRole(i: number) {
  if ([3, 10, 16].includes(i)) return "Defesa";
  if ([5, 17].includes(i)) return "Produção";
  if ([1, 8, 19, 20].includes(i)) return "Controle";
  return i === 14 ? "Suporte" : "Ataque";
}
export const skills: Record<number, string[]> = {
  0: [
    "Queimadura de 5/s por 4 s",
    "Queimadura de 6 s",
    "Contágio de fogo",
    "Impacto explosivo",
    "Chão em chamas",
    "Salva de três projéteis",
    "Chuva de meteoros a cada 15 s",
  ],
  1: [
    "Lentidão de 40%",
    "Lentidão prolongada",
    "Congelamento a cada 3 disparos",
    "Propagação de gelo",
    "Solo congelante",
    "Tempestade de gelo a cada 10 s",
    "Congelamento global a cada 18 s",
  ],
  2: [
    "Descarga elétrica",
    "Paralisia reforçada",
    "Corrente de quatro alvos",
    "Saltos de maior alcance",
    "Descarga em área",
    "Tempestade a cada 10 s",
    "Tormenta global a cada 18 s",
  ],
  3: [
    "Bloqueio físico",
    "Regeneração ampliada",
    "Resistência de 25%",
    "Espinhos refletem 35%",
    "Raízes imobilizantes",
    "Escudos adjacentes",
    "Proteção e cura em área",
  ],
  5: [
    "Produção de energia",
    "Produção reforçada",
    "25% de chance de energia extra",
    "Intervalo 20% menor",
    "Pulso extra a cada 15 s",
    "Amplifica produtoras vizinhas",
    "Pulso de luz e vigor aliado",
  ],
  7: [
    "Explosão arcana",
    "Raio ampliado",
    "Vulnerabilidade mágica",
    "Detonações secundárias",
    "Campo de energia",
    "Pequenas singularidades",
    "Grande singularidade a cada 15 s",
  ],
};
export function skill(i: number, r: number, base: string) {
  return skills[i]?.[r] ?? (r === 0 ? base : plantRole(i) + " ×" + rarities[r]!.factor.toLocaleString("pt-BR"));
}
