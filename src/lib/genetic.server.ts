import { gameSaveSchema, readGamePreferences } from "./game-save";
import {measure} from "./score.server";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { act, count, start, tick } from "../../.lovable/imports/mutant-garden/game.ts";
import type { GeneticSnapshot } from "../../.lovable/imports/mutant-garden/genetics.ts";
import { victoryInputSchema, type GeneticState, type VictoryInput } from "./genetic";

export type Db = SupabaseClient<Database>;
const probabilitiesSchema = z.array(z.number().finite().min(0).max(100)).length(7);
const ratesSchema = z.array(z.number().int().min(0).max(1_000_000)).min(10);
const costsSchema = z.object({
  dna: z.array(z.number().int().min(0)).length(4),
  bioenergy: z.array(z.number().int().min(0)).length(4),
  cores: z.array(z.number().int().min(0)).length(4),
});
const difficultySchema = z.object({
  healthPerStage: z.number().min(0).max(1),
  baseEnemies: z.number().int().min(20).max(90),
});
const storePricesSchema = z.object({
  genetic_seed: z.number().int().min(0),
  bioenergy_100: z.number().int().min(0),
  seed_pack_crystal: z.number().int().min(0),
  bioimplant: z.number().int().min(0),
});
const baseUpgradeSchema = z.object({
  biomoedas: z.number().int().min(0),
  alphaCores: z.number().int().min(0),
  hpPerLevel: z.number().int().min(1),
  resistancePerLevel: z.number().min(0).max(0.45),
  defensePerLevel: z.number().int().min(1),
});

async function inventory(db:Db,userId:string){
 const data:(Database["public"]["Tables"]["plant_collection"]["Row"] & {origin?:string|null;locked?:boolean;representative?:boolean;hybrid_form?:number|null})[]=[];
 for(let start=0;;start+=500){
 const page=await db.from("plant_collection").select("*").eq("user_id",userId).order("species").order("id").range(start,start+499);
 if(page.error)throw new Error(page.error.message)
 data.push(...page.data)
 if(page.data.length<500)return {data,error:null};
 }
}
// Startup requires only this player's inventory, profile and campaign rules.
async function readRoster(db: Db, userId: string) {
  const [profileResult, plantsResult] = await Promise.all([
    db.from("profiles").select("*").eq("user_id", userId).single(),
    inventory(db,userId),
  ]);
  if (profileResult.error || !profileResult.data) throw new Error("Perfil indisponível");
  const profile = profileResult.data as typeof profileResult.data & {starter_journey?:boolean;welcome_pending?:boolean};
  return { profile, garden: {
    preferences: readGamePreferences(profile.game_preferences,profile.highest_stage),
    friends: gameSaveSchema.shape.friends.catch([]).parse(profile.game_friends),
    profile: {
      userId,
      nickname: profile.nickname,
      avatar: profile.avatar,
      biomoedas: profile.biomoedas,
      bioenergia: profile.bioenergia,
      geneticSeeds: profile.genetic_seeds,
      dnaSamples: profile.dna_samples,
      alphaCores: profile.alpha_cores,
      mutationCrystals: profile.mutation_crystals,
      bioimplants: profile.bioimplants,
      highestStage: profile.highest_stage,
      lastBoss: profile.last_boss,
      baseLevel: profile.base_level,
      starterJourney:profile.starter_journey===true,welcomePending:profile.welcome_pending===true,
      selectedDeck: profile.selected_deck,
      pity: profile.pity,
      lastFreeIncubation: profile.last_free_incubation,
    },
    plants: plantsResult.data.map((plant) => ({
      id: plant.id,starter:plant.origin==="Starter",locked:plant.locked??false,representative:plant.representative??true,
      hybridForm:plant.hybrid_form??null,
      species: plant.species,
      rarity: plant.rarity,
      geneticStage: plant.genetic_stage,
      bioimplant: plant.bioimplant,
    })),
  }, ascensionReady: plantsResult.data.some(p=>typeof p.representative==="boolean") };
}

export async function readGarden(db:Db,userId:string) {
  const [roster, rules] = await Promise.all([
    readRoster(db,userId),
    db.from("game_config").select("value").eq("key","difficulty").single(),
  ]);
  if (rules.error) throw Error("Dificuldade indisponível");
  const prefs=roster.profile.game_preferences;
  const languageUnset=!(prefs && typeof prefs==="object" && "selectedAtLevel" in prefs);
  const firstDay=Date.parse(roster.profile.created_at)>Date.now()-86400000;
  return {...roster.garden,languageUnset,firstDay,difficulty:difficultySchema.parse(rules.data.value)};
}

export async function readGeneticState(db: Db, userId: string): Promise<GeneticState> {
  const [{profile,garden,ascensionReady}, discoveriesResult, claimsResult, configResult, adminResult] = await Promise.all([
    readRoster(db,userId),
    db.from("discovery_history").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
    db.from("cultivation_claims").select("*").eq("user_id", userId).order("claimed_at", { ascending: false }).limit(10),
    db.from("game_config").select("key,value"),
    db.rpc("has_role", { _user_id: userId, _role: "admin" }),
  ]);
  const failure = discoveriesResult.error || claimsResult.error || configResult.error || adminResult.error;
  if (failure) throw new Error(failure.message);
  const config = new Map((configResult.data ?? []).map((row) => [row.key, row.value]));
  const probabilities = probabilitiesSchema.parse(config.get("rarity_probabilities"));
  const cultivationRates = ratesSchema.parse(config.get("cultivation_rates"));
  const evolutionCosts = costsSchema.parse(config.get("evolution_costs"));
  const difficulty = difficultySchema.parse(config.get("difficulty"));
  const storePrices = storePricesSchema.parse(config.get("store_prices"));
  const baseUpgrade = baseUpgradeSchema.parse(config.get("base_upgrade"));
  const bossIndex = profile.last_boss >= 10 ? Math.min(9, Math.floor(profile.last_boss / 10) - 1) : -1;
  const rate = bossIndex >= 0 ? (cultivationRates[bossIndex] ?? 0) : 0;
  const now = Date.now();
  const hours = Math.min(8, Math.max(0, (now - new Date(profile.cultivation_last_claim_at).getTime()) / 3_600_000));
  return {
    ...garden,
    discoveries: (discoveriesResult.data ?? []).map((row) => ({
      id: row.id,
      species: row.species,
      rarity: row.rarity,
      duplicate: row.duplicate,
      dnaGain: row.dna_gain,
      free: row.free,
      createdAt: row.created_at,
    })),
    claims: (claimsResult.data ?? []).map((row) => ({
      id: row.id,
      bossStage: row.boss_stage,
      hours: Number(row.hours),
      amount: row.amount,
      claimedAt: row.claimed_at,
    })),
    ascensionReady,
    probabilities,
    cultivationRates,
    evolutionCosts,
    difficulty,
    storePrices,
    baseUpgrade,
    cultivation: { rate, pending: Math.floor(rate * hours), hours, remainingHours: Math.max(0, 8 - hours) },
    isAdmin: Boolean(adminResult.data),
    serverTime: new Date(now).toISOString(),
  };
}

// A single credit reference for the short first win, even across concurrent devices.
export async function firstWinRef(owner:string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("first-defense/v1/"+owner)));
  bytes[6] = (bytes[6]! & 15) | 80;
  bytes[8] = (bytes[8]! & 63) | 128;
  return Array.from(bytes.slice(0,16),(x,i)=>([4,6,8,10].includes(i)?"-":"")+x.toString(16).padStart(2,"0")).join("");
}
export function replayVictory(input: VictoryInput, genetics: GeneticSnapshot, rules: { healthPerStage: number; baseEnemies: number }, baseLevel = 1, raid=-1, weights?:number[]) {
  const valid = victoryInputSchema.parse(input);
  const game = start(valid.deck, valid.stage, genetics, rules, baseLevel,raid);
  if (valid.firstDefense && !game.firstDefense) throw Error("Invalid first defense");
  let defended = false;
  const audit=measure(game);
  let cursor = 0;
  let previousTick = -1;
  let previousSeq = -1;
  for (const action of valid.actions) {
    if (action.tick < previousTick || (action.tick === previousTick && action.seq <= previousSeq)) {
      throw new Error("A sequência de ações está fora de ordem");
    }
    previousTick = action.tick;
    previousSeq = action.seq;
  }
  for (let step = 0; step < 12_000 && !game.end; step++) {
    while (cursor < valid.actions.length && valid.actions[cursor]!.tick === game.step) {
      const action = valid.actions[cursor]!;
      const {power,pulse}=game,n=game.p.length;
      act(game, action.i, action.x, action.y);
      if (game.firstDefense && game.p.length>n && action.i===0 && action.y===2) defended=true;
      audit.action(action.i,action.x,action.y,power,pulse,n);
      cursor++;
    }
    if (valid.actions[cursor] && valid.actions[cursor]!.tick < game.step) throw new Error("Ação em um passo inválido");
    tick(game,audit.meter);
  }
  if (game.firstDefense && !valid.loss && !defended) throw Error("Plante Brasa na fileira central");
  if (cursor !== valid.actions.length) throw new Error("Existem ações depois do encerramento");
  if (valid.loss ? game.base.hp > 0 || game.end !== "Base destruída" : game.end !== "Jardim protegido" || game.base.hp <= 0 || game.n !== count(game)) {
    throw new Error("O replay não comprova uma vitória");
  }
  return { stage: valid.stage, actions: valid.actions.length, ticks: game.step, kills: game.kills, ...audit.finish(weights) };
}

export async function loadBattleRules(db: Db, userId: string, deck: number[]) {
  const [profileResult, plantsResult, configResult] = await Promise.all([
    db.from("profiles").select("*").eq("user_id", userId).single(),
    inventory(db,userId),
    db.from("game_config").select("key,value").eq("key", "difficulty").single(),
  ]);
  if (profileResult.error || plantsResult.error || configResult.error) throw new Error("Não foi possível validar a formação");
  const roster=plantsResult.data.filter(p=>p.representative!==false);
  const owned = new Map(roster.map((plant) => [plant.species, plant]));
  if (deck.length<2 || deck.length>6 || new Set(deck).size!==deck.length || deck.some((species) => !owned.has(species))) throw new Error("A equipe contém espécies não descobertas");
  const genetics: GeneticSnapshot = {starterJourney:(profileResult.data as {starter_journey?:boolean}).starter_journey===true, growth: [], rarity: [], implant: [] };
  for (const plant of roster) {
    genetics.growth[plant.species] = plant.genetic_stage;
    genetics.rarity[plant.species] = plant.rarity;
    if(plant.hybrid_form!=null)(genetics.forms??=[])[plant.species]=plant.hybrid_form;
    genetics.implant[plant.species] = plant.bioimplant;
  }
  return {
    highestStage: profileResult.data.highest_stage,
    baseLevel: profileResult.data.base_level,
    genetics,
    rules: difficultySchema.parse(configResult.data.value),
  };
}

import type {Library,Genome} from "../../.lovable/imports/mutant-garden/mutant.ts"
import {analyze,validate,drawRank} from "../../.lovable/imports/mutant-garden/mutant.ts"
export async function mutantCommand(userId:string,cmd:{action:"list"|"create"|"equip";id:string;slot:number;genes?:Genome|undefined}):Promise<Library>{
 const {supabaseAdmin}=await import("@/integrations/supabase/client.server")
 const rpc=supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as (name:string,args:Record<string,unknown>)=>Promise<{data:Library,error:{message:string}|null}>
 async function call(action:string,price=0,rarity=0){
 const {data,error}=await rpc("mutant_collection",{u:userId,action,ref:cmd.id,spec:cmd.genes??{},price,rarity,position_id:cmd.slot})
 if(error)throw Error("Gênese indisponível. Confira sua coleção e seu saldo.")
 return data
 }
 if(cmd.action!=="create")return call(cmd.action)
 const genes=cmd.genes,lib=await call("list")
 if(!genes)throw Error("Genes ausentes")
 if(lib.items.some(m=>m.id===cmd.id))return lib
 validate(genes,lib.unlocks)
 const cost=analyze(genes).cost
 if(lib.dna<cost)throw Error("DNA insuficiente")
 return call("create",cost,drawRank(genes))
}

export async function recordStats(owner:string,match:string,kills:number,won:boolean){
 const {supabaseAdmin}=await import("@/integrations/supabase/client.server")
 const {error}=await (supabaseAdmin as unknown as SupabaseClient).from("garden_results").insert({owner,match,kills,won})
 if(error&&error.code!=="23505")console.warn("Estatísticas indisponíveis",error.code)
}
