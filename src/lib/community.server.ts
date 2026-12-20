import { z } from "zod";
import type { CommunityState } from "../../.lovable/imports/mutant-garden/missions";
import { COMMUNITY_CHAT, botCanVerify, membership, type Membership } from "./community";
import { gardenRpc } from "./garden-rpc.server";

const ledger = z.object({
  claimed: z.boolean(),
  reward: z.number().int(),
  credited: z.number().int(),
  dna: z.number().int(),
});
async function bot(method: string, body: object): Promise<unknown> {
  const gateway = process.env["LOVABLE_API_KEY"],
    key = process.env["TELEGRAM_API_KEY"];
  if (!gateway || !key) return null;
  try {
    const response = await fetch("https://connector-gateway.lovable.dev/telegram/" + method, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + gateway,
        "X-Connection-Api-Key": key,
      },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) {
      console.error("Community check failed [" + response.status + "]: " + text);
      return null;
    }
    const parsed = JSON.parse(text) as { ok?: boolean; result?: unknown };
    return parsed.ok === true ? parsed.result : null;
  } catch (error) {
    console.error("Community check failed", error instanceof Error ? error.message : "");
    return null;
  }
}
async function verify(tg: string): Promise<Membership> {
  const status = membership(
    await bot("getChatMember", { chat_id: COMMUNITY_CHAT, user_id: Number(tg) }),
    tg,
  );
  if (status !== "absent") return status;
  // "Absent" is only trustworthy when the bot administers the chat.
  const me = (await bot("getMe", {})) as { id?: number } | null;
  if (typeof me?.id !== "number") return "unavailable";
  return botCanVerify(await bot("getChatMember", { chat_id: COMMUNITY_CHAT, user_id: me.id }))
    ? "absent"
    : "unavailable";
}
export async function communityMission(
  u: string,
  tg: string,
  op: "state" | "claim",
): Promise<CommunityState> {
  const state = ledger.parse(await gardenRpc("community_mission", { u, tg, op: "state" }));
  if (state.claimed) return { ...state, status: "member" };
  if (op === "state") return { ...state, status: "pending" };
  const status = await verify(tg);
  if (status !== "member") return { ...state, status };
  // Credit happens inside the protected operation, once per account and Telegram identity.
  return { ...ledger.parse(await gardenRpc("community_mission", { u, tg, op: "claim" })), status };
}
