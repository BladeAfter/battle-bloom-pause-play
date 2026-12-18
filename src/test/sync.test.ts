import { expect, it, vi } from "vitest";
import { readGarden, type Db } from "@/lib/genetic.server";

it("abre o jardim sem consultar loja, histórico ou permissões", async () => {
  const from = vi.fn((table: string) => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      range: () => ({ data: [{ id: "plant", species: 0 }] }),
      single: () => ({
        data:
          table === "profiles"
            ? { highest_stage: 2, selected_deck: [0, 5], dna_samples: 7 }
            : { value: { healthPerStage: 0.12, baseEnemies: 45 } },
      }),
    };
    return chain;
  });
  const result = await readGarden({ from } as unknown as Db, "account");
  expect(result.profile.dnaSamples).toBe(7);
  expect(result.plants[0]?.species).toBe(0);
  expect(from.mock.calls.map((c) => c[0])).toEqual(["profiles", "plant_collection", "game_config"]);
});

const auth = vi.hoisted(() => ({ getUser: vi.fn(), verifyOtp: vi.fn() }));
const login = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ inputValidator: () => ({ handler: () => login }) }),
}));
import { connected } from "@/lib/telegram";
it("reutiliza a sessão validada apenas para o mesmo lançamento e usuário", async () => {
  const app = { initData: "launchA", ready: vi.fn() };
  vi.stubGlobal("Telegram", { WebApp: app });
  try {
    login.mockResolvedValue("otp");
    auth.verifyOtp.mockResolvedValue({ data: { session: { user: { id: "one" } } } });
    auth.getUser.mockResolvedValue({ data: { user: { id: "one" } } });
    await Promise.all([connected(), connected()]);
    expect(await connected()).toBe(true);
    expect(login).toHaveBeenCalledTimes(1);
    auth.getUser.mockResolvedValueOnce({ data: { user: { id: "other" } } });
    await connected();
    expect(login).toHaveBeenCalledTimes(2);
    app.initData = "launchB";
    login.mockRejectedValueOnce(Error("invalid"));
    await expect(connected()).rejects.toThrow("telegram-login");
    expect(login).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("não usa uma sessão salva quando faltam dados assinados do Mini App", async () => {
  vi.stubGlobal("Telegram", { WebApp: { initData: "", initDataUnsafe: { user: { id: 42 } }, ready: vi.fn() } });
  try {
    auth.getUser.mockClear();
    await expect(connected()).rejects.toThrow("telegram-login");
    expect(auth.getUser).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
