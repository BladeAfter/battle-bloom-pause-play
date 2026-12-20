import type { World } from "./exploration.functions";
import type { Database } from "@/integrations/supabase/types";
import type { Rewards } from "../../.lovable/imports/mutant-garden/rewards";
import { gardenRpc } from "./garden-rpc.server";

type Campaign = Database["public"]["Functions"]["get_genetic_leaderboard"]["Returns"];
type Standings = Required<Pick<World, "tower" | "arena" | "arenaDivision" | "clanBoard">> & {
  raid: Pick<World["raid"], "board" | "participants" | "rank">;
};

// Older installations return profile-based rankings inside the gameplay payload.
// Never forward these, even if Cloud has not installed the ranking RPC yet.
async function read<T>(u: string, mode: "campaign" | "explore" | "boss") {
  try {
    return await gardenRpc<T>("bloom_verified_ranks", { u, mode });
  } catch {
    // A failed read must not turn an already committed action into a failed mutation.
    console.warn("Verified ranking unavailable", mode);
    return null;
  }
}
export async function campaignRanking(u: string) {
  const ranks = await read<Campaign>(u, "campaign");
  return (
    ranks?.map((row) => ({
      nickname: row.nickname,
      avatar: row.avatar,
      lastBoss: row.last_boss,
      highestStage: row.highest_stage,
    })) ?? null
  );
}

export async function verifiedWorld(u: string, world: World): Promise<World> {
  if (world.clanBoard && world.arenaDivision) return world;
  const ranks = await read<Standings>(u, "explore");
  return {
    ...world,
    tower: ranks?.tower ?? [],
    arena: ranks?.arena ?? [],
    arenaDivision: ranks?.arenaDivision ?? [],
    clanBoard: ranks?.clanBoard ?? [],
    rankingUnavailable: ranks === null,
    raid: { ...world.raid, ...(ranks?.raid ?? { rank: null, board: [], participants: 0 }) },
  };
}

export async function verifiedBoss(u: string, state: Rewards) {
  if ("verifiedRanking" in state.boss && state.boss.verifiedRanking === true) return state;
  const rank = await read<number>(u, "boss");
  return { ...state, boss: { ...state.boss, rank: rank ?? 0 } };
}
