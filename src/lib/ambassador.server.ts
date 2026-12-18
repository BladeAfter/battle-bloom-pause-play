import { verifyLaunch } from "./telegram.server";

export function hasBloomTag(first: string, last = "") {
  return /(?:^|[^\p{L}\p{M}\p{N}_#])#MutaBloom(?![\p{L}\p{M}\p{N}_])/iu.test(first + " " + last);
}
export async function verifyAmbassador(raw: string, telegramId: string) {
  const bot = process.env["TELEGRAM_BOT_ID"],
    token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!bot || !token?.startsWith(bot + ":")) return "unavailable";
  try {
    const user = await verifyLaunch(raw, bot);
    if (String(user.id) !== telegramId) return "unavailable";
    const res = await fetch("https://api.telegram.org/bot" + token + "/getChat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: user.id }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return "unavailable";
    const { ok, result } = await res.json();
    if (
      ok !== true ||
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
