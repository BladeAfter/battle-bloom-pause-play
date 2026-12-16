import assert from "node:assert/strict";
import { start, spawn, tick, act, seeds, enemies, type Game } from "./game.ts";

function run(g: Game, n: number) {
  for (let j = 0; j < n; j++) tick(g);
}
function enemy(g: Game, x = 4, y = 0, k = 0) {
  spawn(g, k);
  const e = g.e.at(-1)!;
  e.x = x;
  e.y = y;
  e.m = e.h = 1000;
  return e;
}
function hit(g: Game, i: number, x = 4, y = 0) {
  g.b.push({ i, x: x - 0.24, y });
  tick(g);
}
function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-7, actual + " ≠ " + expected);
}
assert.deepEqual(
  [0, 5, 3, 1, 2, 7].map((i) => seeds[i]![2]),
  [60, 50, 40, 80, 110, 135],
);
{
  const g = start(),
    e = enemy(g);
  hit(g, 0);
  assert.equal(e.h, 980);
  run(g, 19);
  assert.equal(e.h, 980);
  run(g, 1);
  assert.equal(e.h, 975);
  run(g, 9);
  hit(g, 0, e.x);
  assert.equal(e.h, 955);
  run(g, 10);
  assert.equal(e.h, 950);
  run(g, 70);
  assert.equal(e.h, 935);
  assert.equal(e.effects.burn, undefined);
  run(g, 20);
  assert.equal(e.h, 935);
  e.h = 24;
  hit(g, 0, e.x);
  run(g, 20);
  assert.ok(!g.e.includes(e));
  assert.deepEqual(e.effects, {});
}
{
  const g = start();
  act(g, 5, 0, 0);
  const power = g.power;
  run(g, 239);
  assert.equal(g.power, power + 239 * 0.25);
  tick(g);
  assert.equal(g.power, power + 60 + 25);
  assert.equal(g.bursts[0]?.kind, "gold");
  run(g, 240);
  assert.equal(g.power, power + 120 + 50);
}
{
  const g = start();
  act(g, 3, 2, 0);
  const p = g.p[0]!;
  assert.equal(p.h, 500);
  p.h = 485;
  run(g, 99);
  assert.equal(p.h, 485);
  tick(g);
  assert.equal(p.h, 495);
  run(g, 100);
  assert.equal(p.h, 500);
  const e = enemy(g, 2.4, 0, 3);
  tick(g);
  assert.equal(e.x, 2.4);
  assert.ok(p.h < 500);
}
{
  const g = start(),
    e = enemy(g);
  hit(g, 1);
  assert.equal(e.h, 985);
  close(4 - e.x, enemies[0]!.speed * 0.05 * 0.6);
  run(g, 99);
  assert.ok(e.effects.slow);
  const x = e.x;
  tick(g);
  assert.equal(e.effects.slow, undefined);
  close(x - e.x, enemies[0]!.speed * 0.05);
}
{
  const g = start();
  act(g, 1, 0, 0);
  const e = enemy(g, 3);
  while (!e.effects.freeze && g.step < 190) tick(g);
  assert.ok(e.effects.freeze);
  assert.equal(g.p[0]?.shots, 5);
  assert.equal(e.h, 925);
  const x = e.x;
  run(g, 39);
  assert.equal(e.x, x);
  tick(g);
  assert.ok(e.x < x);
  assert.equal(e.effects.freeze, undefined);
}
function lightning() {
  const g = start(),
    a = enemy(g),
    c = enemy(g, 6),
    b = enemy(g, 5),
    d = enemy(g, 7);
  hit(g, 2);
  assert.equal(a.h, 965);
  close(b.h, 975.5);
  close(c.h, 982.85);
  assert.equal(d.h, 1000);
  assert.equal(g.bursts.length, 3);
  return g;
}
assert.deepEqual(lightning(), lightning());
{
  const g = start(),
    e = enemy(g);
  g.randomState = 2000;
  for (let n = 0; n < 20 && !e.effects.stun; n++) hit(g, 2, e.x);
  assert.ok(e.effects.stun);
  const x = e.x;
  run(g, 19);
  assert.equal(e.x, x);
  tick(g);
  assert.ok(e.x < x);
  assert.equal(e.effects.stun, undefined);
}
{
  const g = start(),
    a = enemy(g),
    b = enemy(g, 4, 1),
    c = enemy(g, 4, 2);
  hit(g, 7);
  assert.deepEqual([a.h, b.h, c.h], [940, 970, 1000]);
  assert.equal(g.bursts[0]?.kind, "arcane");
  run(g, 12);
  assert.equal(g.bursts.length, 0);
}
console.log("OK: habilidades elementais, custos, expiração e replay");
