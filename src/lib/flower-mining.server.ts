import { gardenRpc } from "./garden-rpc.server";
import type { Mining } from "./flower-mining";
export async function syncFlowers(userId: string) {
  try {
    return await gardenRpc<Mining>("flower_sync", { u: userId });
  } catch (error) {
    // Keep existing balances and inventories usable during the Cloud rollout.
    if (!(error instanceof Error && error.cause === "PGRST202"))
      console.warn("Flower settlement deferred");
    return undefined;
  }
}
