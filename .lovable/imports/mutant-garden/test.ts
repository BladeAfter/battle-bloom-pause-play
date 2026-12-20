import {
  start,
  tick,
  act,
  lane,
  count,
  spawn,
  wound,
  enemyKind,
  damageBase,
} from "./game.ts";
import { baseStats, enemyBaseDamage } from "./base.ts";
import assert from "node:assert/strict";
import { getStageConfig, alphaNames } from "./stages.ts";
import { plantStats, emptyGenetics } from "./genetics.ts";
let g = start();
assert.equal(g.power, 110);
assert.equal(start(undefined, 0, emptyGenetics(), undefined, 1, 0).power, 220);
for (let i = 0; i < 5000; i++) tick(g);
assert.equal(g.end, "Base destruída");
assert.equal(g.base.hp, 0);
g = start();
act(g, 19, 0, 0);
act(g, 1, 9, 0);
assert.equal(g.p.length, 0);
act(g, 0, 0, 0);
act(g, 0, 0, 1);
act(g, 5, 0, 0);
assert.equal(g.power, 50);

assert.equal(getStageConfig(9).alphaName, alphaNames[0]);
assert.equal(getStageConfig(99).alphaName, alphaNames[9]);
assert.ok(getStageConfig(120).enemyCount <= 110);
assert.equal(getStageConfig(1).night, true);
assert.ok(plantStats(emptyGenetics(), 0, 100, 2).hp === 100);
const evolved = emptyGenetics();
evolved.growth[0] = 4;
assert.ok(plantStats(evolved, 0, 100, 2).hp > 100);
assert.ok(plantStats(evolved, 0, 100, 2).interval < 2);
evolved.implant[0] = 2;
assert.ok(plantStats(evolved, 0, 100, 2).hp > 172);

assert.equal(enemyKind(3, count(g)), 8);
assert.equal(enemyKind(6, count(g)), 7);
assert.equal(enemyKind(9, count(g)), 6);
assert.equal(enemyKind(getStageConfig(9).enemyCount - 1, getStageConfig(9).enemyCount, 9), 9);
assert.equal(enemyKind(getStageConfig(99).enemyCount - 1, getStageConfig(99).enemyCount, 99), 18);

g = start();
spawn(g, 7);
let e = g.e[0]!;
wound(e, 100);
assert.equal(e.h, e.m);
assert.equal(e.shield, 140);
wound(e, 140);
assert.equal(e.shield, 0);
assert.equal(e.h, e.m);
wound(e, 100);
assert.equal(e.h, e.m - 55);
assert.equal(e.armor, true);

g = start();
spawn(g, 7);
e = g.e[0]!;
wound(e, 100, false, true);
assert.equal(e.shield, 205);
assert.ok(Math.abs(e.h - (e.m - 44.6875)) < 0.00001);

g = start();
spawn(g, 7);
e = g.e[0]!;
wound(e, 100, true);
assert.equal(e.shield, 215);
assert.equal(e.h, e.m - 75);
assert.equal(e.armor, false);

g = start();
g.n = count(g);
spawn(g, 7);
e = g.e[0]!;
e.h = 0;
tick(g);
assert.equal(g.fallen.length, 1);
assert.equal(g.fallen[0]!.k, 7);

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

g = start();
g.n = count(g) - 1;
spawn(g, 9, g.n);
e = g.e[0]!;
e.ability = 0;
g.bossIntro = 0;
g.p.push({ x: 2, y: e.y, i: 3, h: 540, m: 540, a: 999, tox: 0 });
tick(g);
assert.ok(g.bossCast);
const castRow = g.bossCast!.row;
for (let i = 0; i < 30; i++) tick(g);
assert.ok(g.p.every((plant) => plant.y !== castRow || plant.h < 540));

g = start();
g.n = count(g) - 1;
spawn(g, 9, g.n);
e = g.e[0]!;
e.h = e.m * 0.49;
const beforePhase = g.e.length;
tick(g);
assert.equal(e.phase, 1);
assert.ok(g.e.length >= beforePhase + 2);

assert.deepEqual(baseStats(1), { level: 1, maxHp: 1000, resistance: 0, defense: 8 });
assert.equal(baseStats(2).maxHp, 1250);
assert.equal(baseStats(2).resistance, 0.03);
assert.equal(baseStats(2).defense, 14);
assert.ok(enemyBaseDamage(enemyKind(9, 10, 9), true) > 0);

g = start();
g.n = count(g);
spawn(g, 0, 0);
e = g.e[0]!;
e.x = -0.45;
e.y = 0;
for (let i = 0; i < 7; i++) tick(g);
assert.equal(g.e.length, 1);
assert.ok(g.base.hp < 1000);
const afterFirstStrike = g.base.hp;
for (let i = 0; i < 10; i++) tick(g);
assert.equal(g.base.hp, afterFirstStrike);

g = start();
g.n = count(g);
spawn(g, 0, 0);
spawn(g, 0, 1);
for (const attacker of g.e) attacker.x = -0.45;
for (let i = 0; i < 7; i++) tick(g);
assert.equal(g.e.length, 2);
assert.equal(g.base.hp, 950);

g = start(undefined, 0, emptyGenetics(), undefined, 2);
assert.equal(damageBase(g, 100), 97);
assert.equal(g.base.hp, 1153);
damageBase(g, 10000);
assert.equal(g.base.hp, 0);
assert.equal(g.end, "Base destruída");

g = start();
g.n = count(g);
spawn(g, 0, 0);
e = g.e[0]!;
e.x = -0.45;
for (let i = 0; i < 20; i++) tick(g);
assert.ok(e.h < e.m);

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

// A first-time account needs no paid units, upgrades, DNA or mutant to win.
for(let stage=0;stage<3;stage++){
 const pair=start([0,5],stage,{...emptyGenetics(),starterJourney:true});
 assert.equal(count(pair),[16,25,36][stage]);
 act(pair,5,0,0);
 act(pair,1,1,2);
 assert.equal(pair.p.length,1);
 for(let n=0;n<6000&&!pair.end;n++){
  if(n%10===0){
   for(let col=1;col<4;col++)for(let row=0;row<5;row++)act(pair,0,col,lane(row));
   const threat=pair.e.find(e=>e.x<3||e.k===5);
   if(threat)act(pair,-1,0,threat.y)
  }
  tick(pair)
 }
 assert.equal(pair.end,"Jardim protegido","Starter stage "+stage);
}
