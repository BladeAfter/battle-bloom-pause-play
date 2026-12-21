import { combatSeed, type Game } from "./game.ts";
import { elements, plantStats, rarities } from "./genetics.ts";

export const bossElements = [
  "Terra",
  "Veneno",
  "Gelo",
  "Plasma",
  "Fogo",
  "Natureza",
  "Eletricidade",
  "Sombra",
  "Gravidade",
  "Arcano",
];
export const defaultWeights = [35, 20, 15, 15, 15];
export const unit = (x: number) => Math.max(0, Math.min(1, x));
export function geneticPower(game: Game, performance = 0, weights = defaultWeights) {
  const team = game.deck;
  const roles = new Set<string>(),
    affinity = new Set<string>();
  let power = 0,
    rank = 0,
    level = 0,
    genes = 0;
  for (const i of team) {
    const s = combatSeed(game, i),
      m = i === 24 ? game.mutation : null;
    const a = plantStats(game.genetics, i, s[4], s[6]);
    roles.add(m ? "Ataque" : a.role);
    affinity.add(
      m ? ["Fogo", "Gelo", "Eletricidade", "Veneno", "Sombra", "Luz"][m.element]! : elements[i]!,
    );
    const dps = m ? m.damage / m.interval : (s[7] * a.damage) / Math.max(0.4, a.interval);
    const utility = m ? m.potency : a.ability;
    power += 0.32 * unit((m?.hp ?? a.hp) / 600) + 0.38 * unit(dps / 45) + 0.3 * unit(utility / 2);
    rank += a.rank / (rarities.length - 1);
    level += m ? unit((m.level - 1) / 9) : (game.genetics.growth[i] ?? 0) / 4;
    genes += m
      ? unit(m.stability / 100)
      : unit(
          (game.genetics.implant[i] ?? 0) / 6 + ((game.genetics.forms?.[i] ?? -1) >= 0 ? 0.5 : 0),
        );
  }
  const n = team.length;
  const components = [
    (0.8 * power) / n + (0.1 * roles.size) / 5 + (0.1 * affinity.size) / n,
    rank / n,
    level / n,
    genes / n,
    performance,
  ];
  return Math.round(components.reduce((sum, x, i) => sum + unit(x) * weights[i]!, 0) * 100);
}
export type Rewards = {
  gp: number;
  today: number;
  balance: string;
  weights: number[];
  runs: number;
  limit: number;
  cap: number;
  paused: boolean;
  seconds: number;
  history: { day: string; amount: number; pool: string }[];
  boss: {
    index: number;
    hp: number;
    max: number;
    damage: number;
    share: number;
    rank: number;
    pool: number;
    estimate: number;
  };
};
export type Receipt = {
  duplicate: boolean;
  reward: number;
  bioenergy?: number;
  cores?: number;
  seeds?: number;
  crystals?: number;
  dna?: number;
  points?: number;
  gp?: number;
  raid?: boolean;
  ep?: number | string;
  damage?: number;
  bonus?: number;
};
