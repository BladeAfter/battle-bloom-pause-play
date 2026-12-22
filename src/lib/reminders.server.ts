import { gardenRpc } from "./garden-rpc.server";
import { bot } from "./community.server";
const messages = {
  pt: [
    "Sua semente floresceu! Abra a incubadora e conheça sua companhia.",
    "Sua expedição terminou. Volte para coletar o resultado.",
  ],
  es: [
    "¡Tu semilla floreció! Abre la incubadora y conoce a tu acompañante.",
    "Tu expedición terminó. Vuelve para recoger el resultado.",
  ],
  en: [
    "Your seed has bloomed! Open the incubator to meet your companion.",
    "Your expedition has returned. Open the game to collect the result.",
  ],
};
export async function dispatchReminders(request: Request) {
  const key = process.env["BLOOM_REMINDER_KEY"];
  if (!key || request.method !== "POST" || request.headers.get("authorization") !== "Bearer " + key)
    return new Response(null, { status: 404 });
  if (!process.env["LOVABLE_API_KEY"] || !process.env["TELEGRAM_API_KEY"])
    return new Response(null, { status: 503 });
  const batch = await gardenRpc<{ chat: string; lang: string; kind: "seed" | "trip" }[]>(
    "guardian_notice",
    {},
  );
  const results = await Promise.all(
    batch.map(async (item) => {
      const texts = item.lang.startsWith("pt")
        ? messages.pt
        : item.lang.startsWith("es")
          ? messages.es
          : messages.en;
      const text = texts[item.kind === "seed" ? 0 : 1];
      return !!(await bot("sendMessage", {
        chat_id: item.chat,
        text: text + "\nhttps://t.me/mutabloombot?startapp",
        disable_notification: true,
      }));
    }),
  );
  return Response.json({ reserved: batch.length, delivered: results.filter(Boolean).length });
}
