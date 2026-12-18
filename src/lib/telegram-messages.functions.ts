import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { telegramAnnouncementSchema, telegramPreferencesSchema } from "./telegram-messages";

export const telegramPreferencesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("telegram_preferences")
      .select("announcements,reminders").eq("user_id", context.userId).maybeSingle();
    if (error) throw Error("Não foi possível consultar suas mensagens.");
    return { ...data, announcements: data?.announcements ?? false, reminders: data?.reminders ?? false,
      linked: /^\d{1,16}$/.test(String(context.claims.app_metadata?.["telegram_id"] ?? "")) };
  });

export const saveTelegramPreferencesFn = createServerFn({ method: "POST" })
  .inputValidator(telegramPreferencesSchema).middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const chatId = String(context.claims.app_metadata?.["telegram_id"] ?? "");
    if (!/^\d{1,16}$/.test(chatId)) throw Error("Abra o jogo pelo bot oficial para autorizar mensagens.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: previous, error: readError } = await supabaseAdmin.from("telegram_preferences")
      .select("reminders,next_reminder_at").eq("user_id", context.userId).maybeSingle();
    if (readError) throw Error("Não foi possível consultar suas preferências.");
    const { error } = await supabaseAdmin.from("telegram_preferences").upsert({
      user_id: context.userId, chat_id: chatId, ...data,
      next_reminder_at: previous?.reminders ? previous.next_reminder_at : new Date(Date.now() + 3 * 86400000).toISOString(),
    });
    if (error) throw Error("Não foi possível salvar suas preferências.");
    return { ok: true };
  });

export const telegramAnnouncementsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).handler(async ({ context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !allowed) throw Error("Acesso administrativo necessário.");
    const { data, error } = await context.supabase.from("telegram_announcements")
      .select("id,message,category,scheduled_at").order("created_at", { ascending: false }).limit(20);
    if (error) throw Error("Não foi possível consultar os avisos.");
    return data ?? [];
  });

export const queueTelegramAnnouncementFn = createServerFn({ method: "POST" })
  .inputValidator(telegramAnnouncementSchema).middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !allowed) throw Error("Acesso administrativo necessário.");
    const { data: id, error } = await context.supabase.rpc("queue_telegram_announcement", {
      p_message: data.message, p_category: data.category, p_schedule: data.scheduledAt,
    });
    if (error) throw Error("Não foi possível agendar o aviso.");
    const { dispatchTelegramMessages } = await import("./telegram-bot.server");
    const delivery = await dispatchTelegramMessages().catch(() => null);
    return { id, delivery };
  });