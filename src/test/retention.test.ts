import { it, expect } from "vitest";
import { start, act, tick, count } from "../../.lovable/imports/mutant-garden/game";
import { firstWinRef, replayVictory } from "../lib/genetic.server";
import { deviceLanguage, translate, languageIndex } from "../lib/mutabloom-language";
import { nextGift, type Journey } from "../lib/journey";
const setup = { starterJourney: true, firstDefense: true, growth: [], implant: [], rarity: [] };
const rules = { baseEnemies: 30, healthPerStage: 0.1 };
const input = {
  firstDefense: true as const,
  matchId: "416da5a8-24bc-4dd6-a13a-11e93ef541db",
  stage: 0,
  deck: [0, 5],
  actions: [
    { tick: 0, seq: 0, i: 5, x: 0, y: 2 },
    { tick: 0, seq: 1, i: 0, x: 2, y: 2 },
  ],
};
it("a primeira defesa real cabe em 45 segundos e o servidor reproduz as ações", () => {
  const g = start([0, 5], 0, setup, rules);
  for (const a of input.actions) act(g, a.i, a.x, a.y);
  while (!g.end && g.step < 900) tick(g);
  expect(g.end).toBe("Jardim protegido");
  expect(g.kills).toBe(5);
  expect(g.t).toBeLessThanOrEqual(45);
  expect(replayVictory(input, setup, rules)).toMatchObject({ kills: 5, ticks: g.step });
  expect(() => replayVictory({ ...input, actions: [] }, setup, rules)).toThrow();
});
it("não encurta replays, fases posteriores, contas antigas ou chefes", () => {
  const normal = { ...setup, firstDefense: false };
  expect(count(start([0, 5], 0, normal, rules))).toBe(16);
  expect(count(start([0, 5], 1, setup, rules))).toBe(25);
  expect(start([0, 5], 0, { ...setup, starterJourney: false }, rules).firstDefense).toBe(false);
  expect(start([0, 5], 0, setup, rules, 1, 0).firstDefense).toBe(false);
  expect(() => replayVictory(input, normal, rules)).toThrow("Invalid first defense");
});
it("deduplica a primeira vitória por conta, mesmo em aparelhos diferentes", async () => {
  const key = await firstWinRef("owner-a");
  expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(await firstWinRef("owner-a")).toBe(key);
  expect(await firstWinRef("owner-b")).not.toBe(key);
});
it("preserva objetivos anteriores, sem liberar dias futuros", () => {
  const s: Journey = {
    claimed: [1],
    done: [true, true, true],
    unlocked: 1,
    now: 0,
    won: 0,
    available: true,
    canNotify: false,
    scout: null,
    reminders: false,
  };
  expect(nextGift(s)).toBe(0);
  expect(nextGift({ ...s, unlocked: 3 })).toBe(2);
  expect(nextGift({ ...s, unlocked: 3, claimed: [1, 2, 3] })).toBe(0);
});
it("adapta a primeira orientação ao idioma do Telegram", () => {
  expect(deviceLanguage("pt")).toBe("pt-BR");
  expect(deviceLanguage("es-CU")).toBe("es");
  expect(deviceLanguage("es_MX")).toBe("es");
  expect(deviceLanguage("unknown")).toBe("en");
  expect(
    translate("Toque no círculo. Lótus vai gerar energia para nós!", languageIndex("es")),
  ).toContain("Loto");
});
