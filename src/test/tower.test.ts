import { it, expect } from "vitest";
import { towerCommand } from "../lib/tower.server";
import type { World } from "../lib/exploration.functions";

const world = {
  peak: 3,
  xp: 0,
  buffs: [],
  rules: { floors: 100 },
  runs: [],
  plants: [
    { id: "a", s: 0, power: 80 },
    { id: "b", s: 1, power: 80 },
  ],
} as unknown as World;
const start = { op: "tower", req: "start", n: 4, team: ["a", "b"], stance: 0 };
it("só envia a vitória à versão 0013 depois de derrotar o inimigo", async () => {
  let calls = 0;
  const rpc = async ({ op }: { op: string }) =>
    op === "read" ? world : { ...world, peak: 4, xp: 3 * ++calls };
  let state = await towerCommand(start, rpc);
  expect(state.duel?.turn).toBe(0);
  while (state.duel?.state === "active") {
    expect(calls).toBe(0);
    const d = state.duel;
    state = await towerCommand(
      { ...start, op: "strike", floor: 4, n: d.turn, id: d.id, moves: d.moves, stance: d.threat },
      rpc,
    );
  }
  expect(calls).toBe(1);
  expect(state.duel?.turn).toBeGreaterThan(2);
  expect(state.duel?.foe).toBe(0);
  expect(state.peak).toBe(4);
});
it("mantém o duelo nativo quando o servidor oferece turnos", async () => {
  const ops: string[] = [];
  await towerCommand(start, async ({ op }) => {
    ops.push(op);
    return { ...world, duel: null };
  });
  expect(ops).toEqual(["read", "tower"]);
});
it("recuar não avança o andar", async () => {
  const result = await towerCommand({ ...start, op: "retreat", moves: [] }, async ({ op }) => {
    expect(op).toBe("read");
    return world;
  });
  expect(result.peak).toBe(3);
});
