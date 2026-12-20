import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AllianceState } from "../../.lovable/imports/mutant-garden/alliance";
export const allianceFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      tier: z.number().int().min(0).max(3),
      offset: z.number().int().min(0).max(1000000),
    }),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const meta = context.claims.app_metadata;
    const tg = String(meta?.["telegram_id"] ?? "");
    if (!/^\d{1,16}$/.test(tg)) throw Error("Telegram necessário");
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
    }).catch(async () => {
      // Keep sharing available if the network report cannot be computed.
      const { code } = await gardenRpc<{ code: string }>("alliance", {
        u: context.userId,
        op: "code",
        v: { tg },
      });
      return { code };
    });
    if (!/^[A-Z0-9]{8}$/.test(state.code)) throw Error("Código de indicação inválido");
    if (!("tiers" in state)) return { code: state.code, report: null };
    state.enabled = state.enabled && testnet() && process.env["BLOOM_ALLIANCE_APPROVED"] === "true";
    return { code: state.code, report: state };
  });

export const prepareInviteFn = createServerFn({ method: "POST" })
  .inputValidator(z.string().min(2).max(12))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const token = process.env["TELEGRAM_API_KEY"],
      gateway = process.env["LOVABLE_API_KEY"];
    const tg = String(context.claims.app_metadata?.["telegram_id"] ?? "");
    if (!gateway || !token || !/^\d{1,16}$/.test(tg)) return null;
    const { gardenRpc } = await import("./garden-rpc.server");
    const { invitation } = await import("./invitation");
    await gardenRpc("alliance_join",{u:context.userId,tg,invitation:context.claims.app_metadata?.["bloom_invitation"]??null});
    const { code } = await gardenRpc<AllianceState>("alliance", {
      u: context.userId,
      op: "code",
      v: { tg },
    });
    const response = await fetch(
      "https://connector-gateway.lovable.dev/telegram/savePreparedInlineMessage",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(4000),
        headers: { "content-type": "application/json", Authorization:"Bearer "+gateway, "X-Connection-Api-Key":token },
        body: JSON.stringify({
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
        }),
      },
    ).catch(() => null);
    if (!response?.ok) return null;
    const body = await response.json();
    return body.ok && typeof body.result?.id === "string" ? (body.result.id as string) : null;
  });
