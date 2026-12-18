// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { telegramBotCall } from "../lib/telegram-bot.server";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("never falls back to the Dragonia connection", async () => {
  vi.stubEnv("LOVABLE_API_KEY", "test-only");
  vi.stubEnv("TELEGRAM_API_KEY", "unused-test-connection");
  vi.stubEnv("TELEGRAM_API_KEY_1", "");
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  await expect(telegramBotCall("getChat", { chat_id: 1 })).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
});

it("uses the official connection and returns only the Telegram result", async () => {
  vi.stubEnv("LOVABLE_API_KEY", "test-only");
  vi.stubEnv("TELEGRAM_API_KEY_1", "test-only");
  const request = vi.fn().mockResolvedValue(Response.json({ ok: true, result: { id: 123 } }));
  vi.stubGlobal("fetch", request);
  await expect(telegramBotCall("getChat", { chat_id: 123 })).resolves.toEqual({ id: 123 });
  expect(request.mock.calls[0]?.[0]).toBe("https://connector-gateway.lovable.dev/telegram/getChat");
});

it("rejects Telegram failures even with an HTTP success status", async () => {
  vi.stubEnv("LOVABLE_API_KEY", "test-only");
  vi.stubEnv("TELEGRAM_API_KEY_1", "test-only");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ok: false, error_code: 403 })));
  await expect(telegramBotCall("getChat", { chat_id: 123 })).rejects.toThrow();
});