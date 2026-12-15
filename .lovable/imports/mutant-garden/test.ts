import {
  start,
  tick,
  act,
  lane,
  count,
  spawn,
  wound,
  enemyKind,
} from "./game.ts";
import assert from "node:assert/strict";
let g = start();
for (let i = 0; i < 5000; i++) tick(g);
assert.equal(g.end, "Núcleo perdido");
g = start();
act(g, 19, 0, 0);
act(g, 1, 9, 0);
assert.equal(g.p.length, 0);
act(g, 0, 0, 0);
act(g, 0, 0, 1);
act(g, 5, 0, 0);
assert.equal(g.power, 160);

assert.equal(enemyKind(3, count(g)), 8);
assert.equal(enemyKind(6, count(g)), 7);
assert.equal(enemyKind(9, count(g)), 6);

g = start();
spawn(g, 7);
let e = g.e[0]!;
wound(e, 100);
assert.equal(e.h, e.m);
assert.equal(e.shield, 30);
wound(e, 40);
assert.equal(e.shield, 0);
assert.equal(e.h, e.m - 10);

g = start();
spawn(g, 6);
e = g.e[0]!;
wound(e, 100);
assert.equal(e.h, e.m - 55);
wound(e, 100, true);
assert.equal(e.armor, false);
assert.equal(e.h, e.m - 155);

g = start();
g.n = count(g);
spawn(g, 8);
e = g.e[0]!;
e.x = 4;
tick(g);
assert.ok(Math.abs(e.x - 3.984) < 0.000001);

g = start();
act(g, 3, 0, 0);
g.n = count(g);
spawn(g, 8);
e = g.e[0]!;
e.x = 0.4;
e.y = 0;
const plantHealth = g.p[0]!.h;
tick(g);
assert.equal(g.p[0]!.h, plantHealth - 1.8);

for (let level = 0; level < 3; level++) {
  g = start(undefined, level);
  for (let i = 0; i < 6000 && !g.end; i++) {
    if (i % 10 === 0) {
      for (let x = 0; x < 4; x++)
        for (let j = 0; j < 5; j++) act(g, [0, 0, 1, 2][x], x, lane(j));
      let a = g.e.find((e) => e.x < 3 || e.k === 5);
      if (a) act(g, -1, 0, a.y);
    }
    tick(g);
  }
  console.log(g.end, g.kills, g.t);
  assert.equal(g.end, "Jardim protegido");
}
