import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type Rank = { nickname: string; score: number };
export type Plant = {
  id: string;
  s: number;
  r: number;
  g: number;
  power: number;
  origin: string | null;
  at: string;
  form: number | null;
};
export type World = {
  checkin?: { coins: number[]; dna: number[]; total: number; claimed: boolean };
  patrol: {
    stage: number;
    started: string | null;
    cycles: number;
    limit: number;
    hours: number;
    energy: number;
    xp: number;
    nextMinutes: number;
  };
  duel?: {
    moves?: number[];
    id: string;
    floor: number;
    team: string[];
    power: number;
    enemy: number;
    hp: number;
    foe: number;
    turn: number;
    move: number;
    dealt: number;
    taken: number;
    heal: number;
    charge: number;
    threat: number;
    state: "active" | "won" | "lost";
    xp: number;
  } | null;
  noOpponent?: boolean;
  now: string;
  xp: number;
  peak: number;
  towerToday?: number;
  stage: number;
  slots: number;
  buffs: number[];
  plants: Plant[];
  rules: {
    minutes: number[];
    power: number[];
    stages: number[];
    xp: number[];
    bonus: number[][];
    floors: number;
    attempts: number;
    cap: number;
    members: number;
  };
  runs: { id: string; team: string[]; zone: number; due: string; chance: number }[];
  history: {
    action: string;
    moment: string;
    value: number;
    gain: number;
    detail: {
      opponents?: number[];
      attackers?: number[];
      energy?: number;
      power?: number;
      enemy?: number;
      floor?: number;
    };
  }[];
  garden: Record<string, number>;
  level: number;
  biome: number;
  production: number;
  neighbors: { tag: string; nickname: string }[];
  visit?: { garden: Record<string, number>; level: number; biome: number };
  daily: boolean;
  weekly: boolean;
  dayCount: number;
  weekCount: number;
  raid: {
    battle?: import("./combat").Battle | null;
    rank?: number | null;
    index: number;
    hp: number;
    max: number;
    damage: number;
    hits: number;
    minutes: number;
    claimed: boolean;
    participants: number;
    board: Rank[];
  };
  rating: number;
  defense: number[];
  division: number;
  season: number;
  titles: number[];
  arena: (Rank & { division: number })[];
  arenaDivision?: Rank[];
  clanBoard?: Rank[];
  rankingUnavailable?: boolean;
  role: number | null;
  clan: string | null;
  clans: { clan: string; title: string; description: string; emblem: number; research: number }[];
  members: { tag: string; nickname: string; role: number; points: number }[];
  hunted: boolean;
  raidSum: number;
  mutants: import("../../.lovable/imports/mutant-garden/mutant").Genome[];
  finds: { s: number; r: number; at: string }[];
  recipes: { a: number; b: number; kind: number }[];
  tower: Rank[];
};
export const exploreFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      moves: z.array(z.number().int().min(0).max(3)).max(12).optional(),
      floor: z.number().int().min(1).max(10000).optional(),
      req: z.string().uuid(),
      op: z.string().max(16),
      team: z.array(z.string().uuid()).max(6),
      n: z.number().int().min(0).max(10000),
      stance: z.number().int().min(0).max(3),
      slot: z.number().int().min(0).max(6).optional(),
      id: z.string().uuid().optional(),
      name: z.string().trim().max(24).optional(),
      description: z.string().trim().max(120).optional(),
    }),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    if (!context.claims.app_metadata?.["telegram_id"]) throw Error("Telegram");
    const { gardenRpc } = await import("./garden-rpc.server");
    if (data.op === "raid") throw Error("Atualize a incursão");
    const { towerCommand } = await import("./tower.server");
    const { verifiedWorld } = await import("./rankings.server");
    const world = await towerCommand(data, ({ req, op, ...v }) =>
      gardenRpc<World>("bloom_explore", { u: context.userId, req, op, v }),
    );
    return verifiedWorld(context.userId, world);
  });
export const pulseFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!context.claims.app_metadata?.["telegram_id"]) return false;
    const { gardenRpc } = await import("./garden-rpc.server");
    return gardenRpc<boolean>("bloom_pulse", { u: context.userId });
  });
