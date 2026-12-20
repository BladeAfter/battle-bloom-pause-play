// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import type { World } from "@/lib/exploration.functions";
import type { Rewards } from "../../.lovable/imports/mutant-garden/rewards";
import { gardenRpc } from "@/lib/garden-rpc.server";
import { campaignRanking, verifiedWorld, verifiedBoss } from "@/lib/rankings.server";

vi.mock("@/lib/garden-rpc.server", () => ({ gardenRpc: vi.fn() }));
const rpc = vi.mocked(gardenRpc);
const old = [{ nickname: "Teste", score: 1 }];
const legacy = {
  arena: old,
  tower: old,
  raid: { rank: 1, board: old, participants: 1, hp: 500 },
  clans: [{ title: "Lírios" }],
} as unknown as World;

afterEach(() => {
  rpc.mockReset();
  vi.restoreAllMocks();
});

it("descarta classificações antigas mesmo durante uma falha no banco", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  rpc.mockRejectedValue(new Error("Offline"));
  expect(await campaignRanking("me")).toBeNull();
  expect(await verifiedWorld("me", legacy)).toMatchObject({
    rankingUnavailable: true,
    arena: [],
    arenaDivision: [],
    tower: [],
    clanBoard: [],
    clans: legacy.clans,
    raid: { rank: null, board: [], participants: 0, hp: 500 },
  });
  const result = await verifiedBoss("me", { boss: { rank: 1, hp: 900 } } as Rewards);
  expect(result.boss).toEqual({ rank: 0, hp: 900 });
});

it("usa os resultados verificados com a versão anterior da exploração sem duplicar a operação", async () => {
  const clean = {
    arena: [],
    arenaDivision: [],
    tower: [],
    clanBoard: [],
    raid: { rank: null, board: [], participants: 0 },
  };
  rpc.mockResolvedValueOnce(clean);
  const world = await verifiedWorld("me", legacy);
  expect(world).toMatchObject(clean);
  expect(world.raid.hp).toBe(500);
  expect(await verifiedWorld("me", world)).toBe(world);
  expect(rpc).toHaveBeenCalledExactlyOnceWith("bloom_verified_ranks", { u: "me", mode: "explore" });
});
