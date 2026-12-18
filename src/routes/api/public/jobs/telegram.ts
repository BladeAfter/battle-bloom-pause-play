import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/telegram")({
  server: { handlers: { POST: async ({ request }) => {
    const denied = await authenticateCronRequest(request);
    if (denied) return denied;
    const { dispatchTelegramMessages } = await import("@/lib/telegram-bot.server");
    await dispatchTelegramMessages();
    return Response.json({ ok: true });
  } } },
});