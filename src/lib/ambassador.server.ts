import { verifyLaunch } from "./telegram.server";
import { officialTelegramConfigured, telegramBotCall } from "./telegram-bot.server";

export function hasBloomTag(first: string, last = "") {
  return /(?:^|[^\p{L}\p{M}\p{N}_#])#MutaBloom(?![\p{L}\p{M}\p{N}_])/iu.test(first + " " + last);
}
export async function verifyAmbassador(raw: string, telegramId: string) {
  const bot = process.env["TELEGRAM_BOT_ID"];
  if (!bot || !officialTelegramConfigured()) return "unavailable";
  try {
    const user = await verifyLaunch(raw, bot);
    if (String(user.id) !== telegramId) return "unavailable";
    const result = await telegramBotCall<{ type: string; id: number; first_name: string; last_name?: string }>("getChat", { chat_id: user.id });
    if (
      result?.type !== "private" ||
      result.id !== user.id ||
      typeof result.first_name !== "string" ||
      (result.last_name !== undefined && typeof result.last_name !== "string")
    )
      return "unavailable";
    return hasBloomTag(result.first_name, result.last_name) ? "verified" : "inactive";
  } catch {
    return "unavailable";
  }
}
