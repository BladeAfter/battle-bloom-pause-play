// Community mission: join the official Telegram chat once, verified by the game bot.
export const COMMUNITY_CHAT = "@mutabloomchat";
export const COMMUNITY_LINK = "https://t.me/mutabloomchat";
export type Membership = "member" | "absent" | "unavailable";
// Reads a Telegram ChatMember for the expected player; anything unexpected is not proof.
export function membership(member: unknown, telegramId: string): Membership {
  if (!member || typeof member !== "object") return "unavailable";
  const m = member as { status?: unknown; is_member?: unknown; user?: { id?: unknown; is_bot?: unknown } };
  if (String(m.user?.id ?? "") !== telegramId || m.user?.is_bot === true) return "unavailable";
  if (m.status === "creator" || m.status === "administrator" || m.status === "member") return "member";
  if (m.status === "restricted") return m.is_member === true ? "member" : "absent";
  return m.status === "left" || m.status === "kicked" ? "absent" : "unavailable";
}
// The bot only sees every member reliably while it administers the chat.
export function botCanVerify(member: unknown) {
  const status = (member as { status?: unknown } | null)?.status;
  return status === "administrator" || status === "creator";
}
