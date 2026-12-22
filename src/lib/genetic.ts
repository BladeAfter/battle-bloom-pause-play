import { z } from "zod";

import {rarities} from "../../.lovable/imports/mutant-garden/genetics.ts";
export const rarityNames=rarities.map(r=>r.name);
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
  starterJourney?:boolean;welcomePending?:boolean;
  pity: number;
  lastFreeIncubation: string | null;
};
export type CollectedPlant = {
 starter?:boolean;locked:boolean; representative:boolean;
  id: string;
  species: number;
  rarity: number;
  hybridForm?:number|null;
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
  mining?: import("./flower-mining").Mining | undefined;
  preferences: {quality:number;sound:boolean;stage:number;language:string};
  friends: {name:string;ids:number[]}[];
  profile: GeneticProfile;
  plants: CollectedPlant[];
  discoveries: Discovery[];
  claims: CultivationClaim[];
  ascensionReady:boolean;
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
export type IncubationDrop = {id:string; species: number; rarity: number; duplicate: boolean; dnaGain: number };
export type IncubationResult = { results: IncubationDrop[]; dnaGain: number; reference: string };
export type VictoryAction = { tick: number; seq: number; i: number; x: number; y: number };
export const victoryActionSchema = z.object({
  tick: z.number().int().min(0).max(12_000),
  seq: z.number().int().min(0),
  i: z.number().int().min(-2).max(24),
  x: z.number().int().min(0).max(8),
  y: z.number().int().min(0).max(4),
});
export const victoryInputSchema = z.object({
  firstDefense:z.literal(true).optional(),
  loss:z.boolean().optional(),
  mutantId:z.string().uuid().optional(),
  matchId: z.string().uuid(),
  stage: z.number().int().min(0).max(100_000),
  deck: z.array(z.number().int().min(0).max(23)).min(2).max(6),
  actions: z.array(victoryActionSchema).max(8_000),
});
export type VictoryInput = z.infer<typeof victoryInputSchema>;
export const configSchema = z.object({
  key: z.enum(["cultivation_rates", "evolution_costs", "difficulty", "incubation_limits"]),
  value: z.unknown(),
});
