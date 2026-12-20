import { z } from "zod";
// Telegram Mini Apps third-party validation, production Ed25519 public key.
const publicKey = "e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d";
export async function verifyLaunch(
  raw: string,
  bot: string,
  key = Uint8Array.from(publicKey.match(/../g)!, (v) => parseInt(v, 16)),
) {
  const params = new URLSearchParams(raw);
  const date = Number(params.get("auth_date")),
    now = Date.now() / 1000;
  const sig = params.get("signature");
  const token = process.env["TELEGRAM_BOT_TOKEN"]?.trim();
  const hash = params.get("hash") ?? "";
  if (
    !/^\d+$/.test(bot) ||
    !raw ||
    !Number.isSafeInteger(date) ||
    date < now - 300 ||
    date > now + 30 ||
    new Set(params.keys()).size !== params.size
  )
    throw Error("Reabra o jogo pelo bot.");
  params.delete("hash");
  params.delete("signature");
  params.sort();
  const fields = Array.from(params, ([k, v]) => k + "=" + v).join("\n");
  const encoder = new TextEncoder();
  if (sig) {
    const message = bot + ":WebAppData\n" + fields;
    const signature = Uint8Array.from(atob(sig.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
      c.charCodeAt(0),
    );
    const publicKeyObject = await crypto.subtle.importKey("raw", key, "Ed25519", false, ["verify"]);
    if (
      !(await crypto.subtle.verify("Ed25519", publicKeyObject, signature, encoder.encode(message)))
    )
      throw Error("Abertura do Telegram inválida.");
  } else {
    // Older Telegram clients supply only the bot-specific HMAC.
    if (!token?.startsWith(bot + ":") || !/^[0-9a-f]{64}$/.test(hash))
      throw Error("Reabra o jogo pelo bot.");
    const algorithm = { name: "HMAC", hash: "SHA-256" };
    const salt = await crypto.subtle.importKey(
      "raw",
      encoder.encode("WebAppData"),
      algorithm,
      false,
      ["sign"],
    );
    const secret = await crypto.subtle.sign("HMAC", salt, encoder.encode(token));
    const verifier = await crypto.subtle.importKey("raw", secret, algorithm, false, ["verify"]);
    const mac = Uint8Array.from(hash.match(/../g)!, (v) => parseInt(v, 16));
    if (!(await crypto.subtle.verify("HMAC", verifier, mac, encoder.encode(fields))))
      throw Error("Abertura do Telegram inválida.");
  }
  return z
    .object({
      id: z.number().int().positive().safe(),
      // Telegram omits this optional flag for regular Mini App users.
      is_bot: z.literal(false).optional(),
      username: z.string().max(64).optional(),
      first_name: z.string(),
    })
    .parse(JSON.parse(params.get("user") ?? "null"));
}
// Read only after verifying the whole signed launch. Never use the browser URL.
export function invitationFromLaunch(raw: string) {
  return /^ref_([A-Z0-9]{8})$/.exec(new URLSearchParams(raw).get("start_param") ?? "")?.[1] ?? null;
}
// The first verified login after the reset is the cutoff for every leaderboard.
// Keep it across future logins, including Telegram username changes.
export function rankingStamp(previous: unknown, now: number) {
  return typeof previous === "number" &&
    Number.isSafeInteger(previous) &&
    previous >= 1e12 &&
    previous <= now
    ? previous
    : now;
}
export async function telegramLogin(raw: string) {
  const bot =
    process.env["TELEGRAM_BOT_ID"]?.trim() ||
    process.env["TELEGRAM_BOT_TOKEN"]?.trim().match(/^(\d+):.+$/)?.[1];
  if (!bot) return null;
  const tg = await verifyLaunch(raw, bot);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin.auth.admin;
  const email = "tg-" + tg.id + "@players.invalid";
  const name = (tg.username || tg.first_name).trim().slice(0, 24);
  const verifiedAt = Date.now();
  const meta = {
    telegram_id: String(tg.id),
    telegram_username: tg.username ?? null,
    telegram_is_bot: false,
    bloom_rank_since_ms: verifiedAt,
  };
  const creation = await admin.createUser({
    email,
    email_confirm: true,
    app_metadata: { ...meta, bloom_invitation: invitationFromLaunch(raw) },
    user_metadata: { name: name.length >= 2 ? name : "Guardião" },
  });
  if (
    creation.error &&
    !["email_exists", "user_already_exists"].includes(creation.error.code ?? "")
  )
    throw Error("Não foi possível preparar a conta.");
  const { data, error } = await admin.generateLink({ type: "magiclink", email });
  if (error || String(data.user.app_metadata["telegram_id"]) !== meta.telegram_id)
    throw Error("Identidade indisponível.");
  const previous = data.user.app_metadata;
  if (previous["telegram_is_bot"] === true || previous["is_bot"] === true)
    throw Error("Identidade indisponível.");
  meta.bloom_rank_since_ms = rankingStamp(previous["bloom_rank_since_ms"], verifiedAt);
  if (Object.entries(meta).some(([key, value]) => previous[key] !== value)) {
    const update = await admin.updateUserById(data.user.id, {
      app_metadata: { ...data.user.app_metadata, ...meta },
    });
    if (update.error) throw Error("Não foi possível atualizar o nome.");
  }
  // Save the attribution even when the invited player never visits Alliance.
  // On an installation awaiting the SQL upgrade the original invitation stays in auth metadata.
  const { gardenRpc } = await import("./garden-rpc.server");
  await gardenRpc("alliance_join", {
    u: data.user.id,
    tg: meta.telegram_id,
    invitation: data.user.app_metadata["bloom_invitation"] ?? null,
  }).catch(() => console.warn("Alliance registration deferred"));
  return data.properties.hashed_token;
}
