import { beforeEach, expect, it, vi } from "vitest";
import { journey } from "../lib/journey.server";
import { growthTime } from "../lib/journey";

const api = vi.hoisted(() => ({
  rpc: vi.fn(),
  auth: vi.fn(),
  patch: vi.fn(),
  win: vi.fn(),
  profile: vi.fn(),
}));
vi.mock("@/lib/garden-rpc.server", () => ({ gardenRpc: api.rpc }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    auth: { admin: { getUserById: api.auth, updateUserById: api.patch } },
    from: (table: string) => {
      if (table === "profiles") return { select: () => ({ eq: () => ({ single: api.profile }) }) };
      if (table !== "verified_matches") throw Error("Unexpected source");
      const result = {
        select: () => result,
        eq: () => result,
        order: () => result,
        limit: () => result,
        maybeSingle: api.win,
      };
      return result;
    },
  },
}));
const player = "00000000-0000-4000-8000-000000000003";
beforeEach(() => {
  vi.resetAllMocks();
  api.rpc.mockRejectedValue(new Error("missing", { cause: "PGRST202" }));
  api.auth.mockResolvedValue({ data: { user: { app_metadata: { telegram_id: "43" } } } });
  api.patch.mockResolvedValue({ error: null });
  api.profile.mockResolvedValue({ data: { starter_journey: true } });
  api.win.mockResolvedValue({
    data: { created_at: new Date(Date.now() - growthTime - 1000).toISOString() },
  });
});
it("a incubadora continua disponível sem a nova função, sem antecipar nenhum prêmio", async () => {
  const data = await journey(player, { op: "read" });
  expect(data).toMatchObject({ available: false, canNotify: false, claimed: [], scout: null });
  await expect(journey(player, { op: "claim", day: 1, species: 0 })).rejects.toThrow();
  expect(api.patch).not.toHaveBeenCalled();
});
it("exige uma vitória validada e quatro horas do servidor", async () => {
  api.win.mockResolvedValueOnce({ data: null });
  expect(await journey(player, { op: "hatch" })).toBeNull();
  api.win.mockResolvedValueOnce({ data: { created_at: new Date().toISOString() } });
  await expect(journey(player, { op: "hatch" })).rejects.toThrow("Growing");
  expect(api.patch).not.toHaveBeenCalled();
  const after = await journey(player, { op: "hatch" });
  expect(after?.scout).toBe(1);
  expect(api.patch).toHaveBeenCalledWith(player, { app_metadata: { bloom_scout: true } });
  api.auth.mockResolvedValueOnce({
    data: { user: { app_metadata: { bloom_scout: true, telegram_id: "43" } } },
  });
  expect((await journey(player, { op: "hatch" }))?.scout).toBe(after?.scout);
  expect(api.patch).toHaveBeenCalledTimes(1);
});
it("não tenta liberar a companhia em caso de falha de rede", async () => {
  api.rpc.mockRejectedValueOnce(new Error("network"));
  await expect(journey(player, { op: "hatch" })).rejects.toThrow("network");
  expect(api.patch).not.toHaveBeenCalled();
  expect(api.auth).not.toHaveBeenCalled();
});
