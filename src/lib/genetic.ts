import { z } from "zod";

export const rarityNames = ["Natural", "Híbrida", "Evoluída", "Mutante", "Primordial", "Ômega", "Singularidade"] as const;
export const stageNames = ["Germinação", "Desenvolvimento", "Adaptação", "Metamorfose", "Ascensão Genética"] as const;
export type GeneticProfile = {
  userId: string;
  nickname: string;
  avatar: string;
  biomoedas: number;
  bioenergia: number;
  geneticSeeds: number;
  dnaSamples: number;
  alphaCores: number;
  mutationCrystals: number;
  bioimplants: number;
  highestStage: number;
  lastBoss: number;
  baseLevel: number;
  selectedDeck: number[];
  pity: number;
  lastFreeIncubation: string | null;
};
export type CollectedPlant = {
  id: string;
  species: number;
  rarity: number;
  geneticStage: number;
  bioimplant: number;
};
export type Discovery = {
  id: number;
  species: number;
  rarity: number;
  duplicate: boolean;
  dnaGain: number;
  free: boolean;
  createdAt: string;
};
export type CultivationClaim = { id: string; bossStage: number; hours: number; amount: number; claimedAt: string };
export type GeneticState = {
  profile: GeneticProfile;
  plants: CollectedPlant[];
  discoveries: Discovery[];
  claims: CultivationClaim[];
  probabilities: number[];
  cultivationRates: number[];
  evolutionCosts: { dna: number[]; bioenergy: number[]; cores: number[] };
  difficulty: { healthPerStage: number; baseEnemies: number };
  storePrices: { genetic_seed: number; bioenergy_100: number; seed_pack_crystal: number; bioimplant: number };
  baseUpgrade: { biomoedas: number; alphaCores: number; hpPerLevel: number; resistancePerLevel: number; defensePerLevel: number };
  cultivation: { rate: number; pending: number; hours: number; remainingHours: number };
  isAdmin: boolean;
  serverTime: string;
};
export type IncubationDrop = { species: number; rarity: number; duplicate: boolean; dnaGain: number };
export type IncubationResult = { results: IncubationDrop[]; dnaGain: number; pity: number; reference: string };
export type VictoryAction = { tick: number; seq: number; i: number; x: number; y: number };
export const victoryActionSchema = z.object({
  tick: z.number().int().min(0).max(12_000),
  seq: z.number().int().min(0),
  i: z.number().int().min(-2).max(21),
  x: z.number().int().min(0).max(8),
  y: z.number().int().min(0).max(4),
});
export const victoryInputSchema = z.object({
  matchId: z.string().uuid(),
  stage: z.number().int().min(0).max(100_000),
  deck: z.array(z.number().int().min(0).max(21)).length(6),
  actions: z.array(victoryActionSchema).max(8_000),
});
export type VictoryInput = z.infer<typeof victoryInputSchema>;
export const configSchema = z.object({
  key: z.enum(["rarity_probabilities", "cultivation_rates", "evolution_costs", "difficulty", "incubation_limits"]),
  value: z.unknown(),
});
