import type { World } from "./exploration.functions";
import type { Db } from "./genetic.server";
import type { Rewards } from "../../.lovable/imports/mutant-garden/rewards";
import { gardenRpc } from "./garden-rpc.server";

type Standings = Required<Pick<World, "tower" | "arena" | "arenaDivision" | "clanBoard">> & {
  raid: Pick<World["raid"], "board" | "participants" | "rank">;
};

async function read<T>(u: string, mode: "explore" | "boss") {
  try {
    return await gardenRpc<T>("bloom_verified_ranks", { u, mode });
  } catch (error) {
    if (error instanceof Error && error.cause === "PGRST202") return undefined;
    // A failed read must not turn an already committed action into a failed mutation.
    console.warn("Verified ranking unavailable", mode);
    return null;
  }
}
// Lovable 0015 and the full ranking upgrade expose the same authenticated RPC.
export async function campaignRanking(db: Db) {
  const { data: ranks, error } = await db.rpc("get_genetic_leaderboard");
  if (error) return null;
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
  // 0014 includes check-in, round-based battles and the Telegram-only reset.
  // Never reuse the old 0013 profile boards or historical colony research.
  if (ranks === undefined && world.checkin && "battle" in world.raid) {
    return {
      ...world,
      arenaDivision: world.arena.filter((row) => row.division === world.division),
    };
  }
  return {
    ...world,
    tower: ranks?.tower ?? [],
    arena: ranks?.arena ?? [],
    arenaDivision: ranks?.arenaDivision ?? [],
    clanBoard: ranks?.clanBoard ?? [],
    rankingUnavailable: ranks == null,
    raid: { ...world.raid, ...(ranks?.raid ?? { rank: null, board: [], participants: 0 }) },
  };
}

export async function verifiedBoss(u: string, state: Rewards) {
  if ("verifiedRanking" in state.boss && state.boss.verifiedRanking === true) return state;
  const rank = await read<number>(u, "boss");
  return { ...state, boss: { ...state.boss, rank: rank ?? 0 } };
}
