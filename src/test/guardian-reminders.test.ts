// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { dispatchReminders } from "../lib/reminders.server";
import { gardenRpc } from "../lib/garden-rpc.server";
import { bot } from "../lib/community.server";
vi.mock("../lib/garden-rpc.server", () => ({ gardenRpc: vi.fn() }));
vi.mock("../lib/community.server", () => ({ bot: vi.fn() }));
const request = (key: string) =>
  new Request("https://example.invalid/internal/guardian-reminders", {
    method: "POST",
    headers: { authorization: "Bearer " + key },
  });
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("não reserva avisos sem chave do servidor e conector", async () => {
  vi.stubEnv("BLOOM_REMINDER_KEY", "worker");
  vi.stubEnv("TELEGRAM_API_KEY", "");
  expect((await dispatchReminders(request("no"))).status).toBe(404);
  expect((await dispatchReminders(request("worker"))).status).toBe(503);
  expect(gardenRpc).not.toHaveBeenCalled();
  expect(bot).not.toHaveBeenCalled();
});
it("usa somente os eventos selecionados no banco e não expõe contatos na resposta", async () => {
  vi.stubEnv("BLOOM_REMINDER_KEY", "worker");
  vi.stubEnv("TELEGRAM_API_KEY", "mock");
  vi.stubEnv("LOVABLE_API_KEY", "mock");
  vi.mocked(gardenRpc).mockResolvedValueOnce([
    { chat: "123", lang: "es", kind: "seed" },
    { chat: "456", lang: "pt-BR", kind: "trip" },
  ]);
  vi.mocked(bot).mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce(null);
  const result = await dispatchReminders(request("worker"));
  expect(gardenRpc).toHaveBeenCalledWith("guardian_notice", {});
  expect(bot).toHaveBeenCalledWith(
    "sendMessage",
    expect.objectContaining({ chat_id: "123", text: expect.stringContaining("semilla") }),
  );
  expect(bot).toHaveBeenCalledWith(
    "sendMessage",
    expect.objectContaining({ chat_id: "456", text: expect.stringContaining("expedição") }),
  );
  expect(await result.json()).toEqual({ reserved: 2, delivered: 1 });
});
