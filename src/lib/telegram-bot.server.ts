// This is the MutaBloom connection, not the separately connected Dragonia bot.
export function officialTelegramConfigured() {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["TELEGRAM_API_KEY_1"]);
}

export async function telegramBotCall<T>(method: "getChat" | "savePreparedInlineMessage" | "sendMessage", data: object): Promise<T> {
  if (!officialTelegramConfigured()) throw Error("Bot oficial indisponível.");
  const response = await fetch(`https://connector-gateway.lovable.dev/telegram/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`,
      "X-Connection-Api-Key": process.env["TELEGRAM_API_KEY_1"]!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    console.error("Telegram request failed", response.status);
    throw Error(`Telegram indisponível (${response.status}).`);
  }
  const body = await response.json() as { ok?: boolean; result?: T; error_code?: number };
  if (body.ok !== true || body.result === undefined) {
    console.error("Telegram method failed", body.error_code ?? response.status);
    throw Error("Não foi possível concluir a operação no Telegram.");
  }
  return body.result;
}

export async function dispatchTelegramMessages() {
  if (!officialTelegramConfigured()) throw Error("Bot oficial indisponível.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error: reminderError } = await supabaseAdmin.rpc("queue_telegram_reminders");
  if (reminderError) throw Error("Não foi possível preparar lembretes.");
  const { data, error } = await supabaseAdmin.rpc("claim_telegram_deliveries");
  if (error) throw Error("Não foi possível preparar entregas.");
  let sent = 0, failed = 0;
  // Sequential requests keep the Telegram bot below burst limits.
  for (const item of data ?? []) {
    let status: "sent" | "failed" = "failed";
    try {
      await telegramBotCall("sendMessage", {
        chat_id: item.chat_id, text: item.message,
        reply_markup: { inline_keyboard: [[{ text: "Abrir MutaBloom", web_app: { url: "https://mutabloom.lovable.app/" } }]] },
      });
      status = "sent"; sent++;
    } catch { failed++; }
    const { error: saveError } = await supabaseAdmin.from("telegram_deliveries")
      .update({ status, completed_at: new Date().toISOString() }).eq("id", item.id);
    if (saveError) throw Error("Entrega pendente de confirmação; não será reenviada automaticamente.");
  }
  return { sent, failed };
}