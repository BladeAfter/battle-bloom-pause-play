// @vitest-environment node
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import { toCrossJSON } from "seroval";
import { frameRequest } from "@/lib/game-frame";
import { victoryInputSchema, type VictoryInput } from "@/lib/genetic";

it("serializa a vitória de outra janela e isola o histórico do jogo", () => {
  const input: VictoryInput = runInNewContext(`({
    matchId:"c4f83f50-02f7-4317-9b8b-461111733f1a",
    stage:0,deck:[0,5], actions:[{tick:26,seq:1,i:0,x:3,y:2}]
  })`);
  expect(Object.getPrototypeOf(input)).not.toBe(Object.prototype);
  const request = frameRequest(input);
  expect(Object.getPrototypeOf(request.data.actions[0])).toBe(Object.prototype);
  expect(() => toCrossJSON(request)).not.toThrow();
  expect(victoryInputSchema.parse(request.data)).toEqual(input);
  input.actions.length = 0;
  input.deck.reverse();
  expect(request.data.actions).toHaveLength(1);
  expect(request.data.deck).toEqual([0, 5]);
});

it("aceita o início da partida e a equipe em WebViews sem structuredClone", () => {
  vi.stubGlobal("structuredClone", undefined);
  try {
    const begin = runInNewContext("({stage:0,deck:[0,5],raid:-1,mutantId:undefined})");
    expect(() => toCrossJSON(frameRequest(begin))).not.toThrow();
    expect(frameRequest({ deck: begin.deck }).data.deck).toEqual([0, 5]);
    expect(frameRequest(null).data).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});
