import assert from "node:assert/strict";
import { act, start, spawn, tick, seeds, type Game } from "./game.ts";
import { emptyGenetics, plantStats, rarities } from "./genetics.ts";
import { pulse, impact, fields, damagePlant } from "./ascension.ts";
import { wound } from "./game.ts";
function create(i: number, r: number) {
  const snap = emptyGenetics();
  snap.rarity[i] = r;
  const g = start([i], 0, snap);
  g.power = 220; // Isolate ability tests from campaign opening costs.
  act(g, i, 0, 0);
  for (let j = 0; j < 5; j++) {
    spawn(g, 0);
    Object.assign(g.e.at(-1)!, { y: j === 4 ? 4 : 0, x: 0.5 + j * 0.34, h: 10000, m: 10000 });
  }
  const seed = seeds[i]!,
    s = plantStats(snap, i, seed[4], seed[6]);
  assert.equal(g.power, 220 - seed[2]);
  assert.equal(g.p[0]!.m, s.hp);
  return { g, s, p: g.p[0]!, e: g.e[0]! };
}
function run(g: Game, n: number) {
  for (let j = 0; j < n; j++) tick(g);
}
function hit(i: number, r: number) {
  const setup = create(i, r),
    { g, p } = setup;
  p.a = Infinity;
  g.b.push({ i, x: 0.26, y: 0 });
  tick(g);
  return setup;
}
assert.equal(
  rarities.reduce((a, b) => a + b.chance * 10, 0),
  1000,
);
for (let r = 0; r < 7; r++) {
  for (let i = 0; i < seeds.length; i++) {
    const { g, s } = create(i, r);
    const m = rarities[r]!.factor;
    assert.equal(s.factor, m);
    if (s.role === "Ataque") assert.equal(s.damage, m);
    if (s.role === "Defesa") assert.equal(s.hp, Math.round(seeds[i]![4] * m));
    if (s.role === "Produção") assert.equal(s.ability, m);
    if (s.role === "Controle") assert.equal(s.duration, m);
    run(g, 400);
    assert.ok(g.fields.length <= 40 && g.bursts.length <= 128);
    assert.ok(g.e.every((e) => Number.isFinite(e.h + e.x)));
  }
  const brasa = hit(0, r);
  assert.equal(brasa.e.effects.burn?.until, r ? 121 : 81);
  assert.equal(!!brasa.g.e[1]!.effects.burn, r >= 2);
  assert.equal(brasa.g.e[1]!.h < 10000, r >= 3);
  assert.equal(brasa.g.fields.length > 0, r >= 4);
  const ice = hit(1, r);
  assert.equal(ice.e.effects.slow?.until, 1 + Math.round(20 * Math.min(8, 5 * ice.s.duration)));
  assert.equal(!!ice.g.e[1]!.effects.slow, r >= 3);
  assert.equal(ice.g.fields.length > 0, r >= 4);
  const nova = hit(7, r);
  assert.equal(!!nova.e.vulnerable, r >= 2);
  assert.equal(nova.g.bursts.length > 1, r >= 3);
  assert.equal(
    nova.g.fields.some((f) => f.kind === "gravity"),
    r >= 5,
  );
  const bolt = hit(2, r);
  assert.equal(bolt.g.e[3]!.h < 10000, r >= 2);
  const root = create(3, r);
  root.p.h -= 80;
  run(root.g, 1);
  assert.equal(root.g.e[0]!.h < 10000, r >= 3);
  assert.ok(Math.abs(root.p.m - root.p.h - 80 - (r >= 2 ? 1.05 : 1.4)) < 0.001);
  const sun = create(5, r);
  sun.g.e = [];
  sun.p.a = 0;
  tick(sun.g);
  assert.ok(sun.g.power >= 170.125 + Math.round(25 * sun.s.factor));
  assert.equal(sun.s.interval, r >= 3 ? 12 * 0.8 : 12);
}
for (const i of [0, 1, 2, 3, 5, 7]) {
  const { g, p, s } = create(i, 6);
  g.step = 360;
  g.t = 18;
  const ally = { ...p, i: 5, x: 1, h: 40, m: 100 };
  g.p.push(ally);
  pulse(g, p, s, wound);
  const after = JSON.stringify(g);
  pulse(g, p, s, wound);
  assert.equal(JSON.stringify(g), after);
  if (i === 0) assert.ok(g.e.every((e) => e.effects.burn));
  if (i === 1) assert.ok(g.e.every((e) => e.effects.freeze));
  if (i === 2) assert.ok(g.e.every((e) => e.effects.stun));
  if (i === 3) {
    assert.ok(g.e[0]!.root > 18);
    assert.equal(ally.h, 70);
    damagePlant(ally, 55);
    assert.equal(ally.h, 70);
  }
  if (i === 5) assert.ok(ally.vigor && ally.radiance);
  if (i === 7) {
    const x = g.e[1]!.x;
    g.step += 10;
    fields(g, wound);
    assert.ok(g.e[1]!.x < x);
  }
}
const multi = create(0, 5);
multi.g.e.forEach((e) => (e.x += 3));
run(multi.g, 6);
assert.equal(multi.g.b.length, 3);
const triple = create(1, 2);
triple.g.e.forEach((e) => (e.x += 1));
run(triple.g, 80);
assert.ok(triple.e.effects.freeze);
const fire = create(0, 4);
for (let i = 0; i < 120; i++) impact(fire.g, 0, fire.e, fire.s, wound, true);
assert.equal(fire.g.fields.length, 1);
fire.p.a = Infinity;
run(fire.g, 61);
assert.equal(fire.g.fields.length, 0);
console.log("OK: 168 combinações, fusões de efeitos, pulsos e limites");
