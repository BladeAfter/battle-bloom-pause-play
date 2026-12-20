// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { communityMission } from "@/lib/community.server";
import { gardenRpc } from "@/lib/garden-rpc.server";

vi.mock("@/lib/garden-rpc.server", () => ({ gardenRpc: vi.fn() }));
const rpc = vi.mocked(gardenRpc);
const request = vi.fn();
const state = { claimed: false, credited: 0, reward: 1, dna: 2 };
const claim = () => communityMission("owner", "42", "claim");
const reply = (result: unknown) =>
  request.mockResolvedValueOnce(Response.json({ ok: true, result }));

beforeEach(() => {
  vi.stubEnv("LOVABLE_API_KEY", "test");
  vi.stubEnv("TELEGRAM_API_KEY", "test");
  vi.stubGlobal("fetch", request.mockReset());
  vi.spyOn(console, "warn").mockImplementation(() => {});
  rpc.mockReset().mockResolvedValueOnce(state);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("preserva a missão quando o conector está desligado", async () => {
  vi.stubEnv("TELEGRAM_API_KEY", "");
  expect(await claim()).toEqual({ ...state, status: "unavailable" });
  expect(request).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledTimes(1);
});

it("não registra o corpo do erro do conector", async () => {
  request.mockResolvedValueOnce(new Response("private-account", { status: 403 }));
  expect((await claim()).status).toBe("unavailable");
  expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("private-account");
  expect(rpc).toHaveBeenCalledTimes(1);
});

it.each([
  ["member", "unavailable"],
  ["administrator", "absent"],
])("confere o acesso do bot (%s) antes de indicar ausência", async (role, expected) => {
  reply({ status: "left", user: { id: 42, is_bot: false } });
  reply({ id: 99, is_bot: true });
  reply({ status: role, user: { id: 99, is_bot: true } });
  expect((await claim()).status).toBe(expected);
  expect(request).toHaveBeenCalledTimes(3);
  expect(rpc).toHaveBeenCalledTimes(1);
});

it("só pede crédito após confirmar a conta no grupo", async () => {
  reply({ status: "member", user: { id: 42, is_bot: false } });
  rpc.mockResolvedValueOnce({ ...state, claimed: true, credited: 1, dna: 3 });
  expect(await claim()).toMatchObject({ claimed: true, status: "member" });
  expect(JSON.parse(request.mock.calls[0]![1].body)).toEqual({
    chat_id: "@mutabloomchat",
    user_id: 42,
  });
  expect(rpc).toHaveBeenLastCalledWith("community_mission", { u: "owner", tg: "42", op: "claim" });
});
