import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AllianceState } from "../../.lovable/imports/mutant-garden/alliance";
export const allianceFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      tier: z.number().int().min(0).max(3),
      offset: z.number().int().min(0).max(1000000),
    }),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const meta = context.claims.app_metadata;
    const tg = String(meta?.["telegram_id"] ?? "");
    if (!/^\d{1,16}$/.test(tg)) throw Error("Telegram required");
    const { gardenRpc, testnet } = await import("./garden-rpc.server");
    await gardenRpc("alliance_join", {
      u: context.userId,
      tg,
      invitation: meta?.["bloom_invitation"] ?? null,
    });
    const state = await gardenRpc<AllianceState>("alliance", {
      u: context.userId,
      op: "state",
      v: { tg, ...data },
    });
    state.enabled = state.enabled && testnet() && process.env["BLOOM_ALLIANCE_APPROVED"] === "true";
    return state;
  });

export const prepareInviteFn = createServerFn({ method: "POST" })
  .validator(z.string().min(2).max(12))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { officialTelegramConfigured, telegramBotCall } = await import("./telegram-bot.server");
    const bot = process.env["TELEGRAM_BOT_ID"];
    const tg = String(context.claims.app_metadata?.["telegram_id"] ?? "");
    if (!bot || !officialTelegramConfigured() || !/^\d{1,16}$/.test(tg)) return null;
    const { gardenRpc } = await import("./garden-rpc.server");
    const { invitation } = await import("./invitation");
    const { code } = await gardenRpc<AllianceState>("alliance", {
      u: context.userId,
      op: "state",
      v: { tg, tier: 0, offset: 0 },
    });
    const result = await telegramBotCall<{ id: string }>("savePreparedInlineMessage", {
          user_id: Number(tg),
          allow_user_chats: true,
          allow_group_chats: true,
          allow_channel_chats: true,
          allow_bot_chats: false,
          result: {
            type: "article",
            id: crypto.randomUUID(),
            title: "Muta Bloom · Bloom Alliance",
            input_message_content: { message_text: invitation(code, data) },
          },
    }).catch(() => null);
    return typeof result?.id === "string" ? result.id : null;
  });
