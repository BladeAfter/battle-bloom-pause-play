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
  if (
    !/^\d+$/.test(bot) ||
    !sig ||
    !Number.isSafeInteger(date) ||
    date < now - 300 ||
    date > now + 30 ||
    new Set(params.keys()).size !== params.size
  )
    throw Error("Reabra o jogo pelo bot.");
  params.delete("hash");
  params.delete("signature");
  params.sort();
  const message = bot + ":WebAppData\n" + Array.from(params, ([k, v]) => k + "=" + v).join("\n");
  const signature = Uint8Array.from(atob(sig.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
  const publicKeyObject = await crypto.subtle.importKey("raw", key, "Ed25519", false, ["verify"]);
  if (
    !(await crypto.subtle.verify(
      "Ed25519",
      publicKeyObject,
      signature,
      new TextEncoder().encode(message),
    ))
  )
    throw Error("Abertura do Telegram inválida.");
  return z
    .object({
      id: z.number().int().positive().safe(),
      username: z.string().max(64).optional(),
      first_name: z.string(),
      last_name: z.string().max(256).optional(),
      photo_url: z.string().url().max(2048).optional(),
      language_code: z.string().max(16).optional(),
    })
    .parse(JSON.parse(params.get("user") ?? "null"));
}
// Read only after verifying the whole signed launch. Never use the browser URL.
export async function launchProof(raw: string, bot: string) {
  const sig = new URLSearchParams(raw).get('signature') ?? '';
  const bytes = Uint8Array.from(atob(sig.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const prefix = new TextEncoder().encode(bot + ':');
  const canonical = new Uint8Array(prefix.length + bytes.length);
  canonical.set(prefix); canonical.set(bytes, prefix.length);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', canonical)),
    v => v.toString(16).padStart(2, '0')).join('');
}
export function invitationFromLaunch(raw: string) {
  return /^ref_([A-Z0-9]{8})$/.exec(new URLSearchParams(raw).get("start_param") ?? "")?.[1] ?? null;
}
export async function telegramLogin(raw: string) {
  const bot = process.env["TELEGRAM_BOT_ID"]?.trim();
  if (!bot) return null;
  const tg = await verifyLaunch(raw, bot);
  // Telegram's Ed25519 proof avoids requiring the private bot token.
  // Bind retries to an HttpOnly browser key so a copied launch cannot be exchanged elsewhere.
  const { getCookie, setCookie } = await import('@tanstack/react-start/server');
  const cookie = getCookie('mutabloom-launch');
  const browser = cookie && z.string().uuid().safeParse(cookie).success ? cookie : crypto.randomUUID();
  const proof = await launchProof(raw, bot);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const claim = await supabaseAdmin.rpc('claim_telegram_launch', {
    p_proof: proof, p_browser: browser, p_telegram: String(tg.id),
  });
  if (claim.error || !claim.data) throw Error('Reabra o jogo pelo bot oficial.');
  setCookie('mutabloom-launch', browser, { httpOnly: true, secure: true, sameSite: 'none', path: '/', maxAge: 86400 });
  const admin = supabaseAdmin.auth.admin;
  const email = "tg-" + tg.id + "@players.invalid";
  const name = (tg.username || tg.first_name).trim().slice(0, 24);
  const meta = { telegram_id: String(tg.id), telegram_username: tg.username ?? null };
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
  if (error || data.user.app_metadata["telegram_id"] !== meta.telegram_id)
    throw Error("Identidade indisponível.");
  const profile = await supabaseAdmin.from('profiles').update({
    telegram_id: meta.telegram_id, telegram_username: meta.telegram_username,
    telegram_first_name: tg.first_name, telegram_last_name: tg.last_name ?? null,
    telegram_photo_url: tg.photo_url ?? null, telegram_language: tg.language_code ?? null,
    last_seen_at: new Date().toISOString(),
  }).eq('user_id', data.user.id);
  if (profile.error) throw Error('Não foi possível carregar sua conta.');
  if (data.user.app_metadata["telegram_username"] !== meta.telegram_username) {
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
