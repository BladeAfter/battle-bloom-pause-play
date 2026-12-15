import { start, tick, act, lane } from "./game.ts";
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
