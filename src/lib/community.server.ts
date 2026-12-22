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
export async function bot(method: string, body: object): Promise<unknown> {
  const gateway = process.env["LOVABLE_API_KEY"],
    key = process.env["TELEGRAM_API_KEY"];
  if (!gateway || !key) {
    console.warn("Community mission: Telegram connector not configured");
    return null;
  }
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
    if (!response.ok) {
      // Do not log the gateway body, which can include account details.
      console.warn("Community mission: connector request failed", method, response.status);
      return null;
    }
    const parsed = (await response.json()) as { ok?: boolean; result?: unknown };
    if (parsed.ok !== true) console.warn("Community mission: Telegram rejected request", method);
    return parsed.ok === true ? parsed.result : null;
  } catch {
    console.warn("Community mission: no valid Telegram response", method);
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
  const botMember = await bot("getChatMember", { chat_id: COMMUNITY_CHAT, user_id: me.id });
  if (botCanVerify(botMember)) return "absent";
  if (botMember) console.warn("Community mission: bot admin access not confirmed", COMMUNITY_CHAT);
  return "unavailable";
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
