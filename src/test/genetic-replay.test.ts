import { describe, expect, it } from "vitest";
import { act, combatSeed, lane, start, tick } from "../../.lovable/imports/mutant-garden/game";
import { emptyGenetics } from "../../.lovable/imports/mutant-garden/genetics";
import { replayVictory } from "@/lib/genetic.server";
import type { VictoryInput } from "@/lib/genetic";

function winningReplay(): VictoryInput {
  const game = start(undefined, 0);
  const actions: VictoryInput["actions"] = [];
  function place(i: number, x: number, y: number) {
    if (i >= 0 && game.power < combatSeed(game, i)[2]) return;
    actions.push({ tick: game.step, seq: actions.length, i, x, y });
    act(game, i, x, y);
  }
  for (let step = 0; step < 6000 && !game.end; step++) {
    if (step % 10 === 0) {
      for (let x = 0; x < 4; x++) for (let row = 0; row < 5; row++) place([0, 0, 1, 2][x]!, x, lane(row));
      const threat = game.e.find((enemy) => enemy.x < 3 || enemy.k === 5);
      if (threat) place(-1, 0, threat.y);
    }
    tick(game);
  }
  return { matchId: crypto.randomUUID(), stage: 0, deck: game.deck, actions };
}

describe("confirmação determinística de vitória", () => {
  it("aceita uma partida realmente vencida", () => {
    const result = replayVictory(winningReplay(), emptyGenetics(), { healthPerStage: 0.12, baseEnemies: 45 });
    expect(result.kills).toBe(45);
    expect(result.gp).toBeGreaterThan(0);
    expect(result.score).toBeGreaterThan(0);
    expect(result.energy).toBeGreaterThan(0);
    expect(result.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(result.stage).toBe(0);
  });
  it("rejeita uma reivindicação sem as ações da vitória", () => {
    const input = { ...winningReplay(), actions: [] };
    expect(() => replayVictory(input, emptyGenetics(), { healthPerStage: 0.12, baseEnemies: 45 })).toThrow("replay não comprova");
  });
  it("rejeita ações fora da ordem temporal", () => {
    const input = winningReplay();
    [input.actions[0]!, input.actions[1]!] = [input.actions[1]!, input.actions[0]!];
    expect(() => replayVictory(input, emptyGenetics(), { healthPerStage: 0.12, baseEnemies: 45 })).toThrow("fora de ordem");
  });
});

it("replays a starter campaign with the two owned species and server-selected rules",()=>{
 const snapshot={...emptyGenetics(),starterJourney:true};
 const game=start([0,5],0,snapshot);
 const actions:VictoryInput["actions"]=[];
 function place(i:number,x:number,y:number){
  const size=game.p.length;
  act(game,i,x,y);
  if(game.p.length!==size)actions.push({tick:game.step,seq:actions.length,i,x,y});
 }
 place(5,0,0);
 while(!game.end&&game.step<6000){
  if(game.step%10===0)for(let x=1;x<=3;x++)for(let row=0;row<5;row++)place(0,x,lane(row));
  tick(game);
 }
 const input={matchId:crypto.randomUUID(),stage:0,deck:[0,5],actions};
 const rules={healthPerStage:.12,baseEnemies:45};
 expect(replayVictory(input,snapshot,rules).kills).toBe(16);
 expect(()=>replayVictory({...input,deck:[0]},snapshot,rules)).toThrow();
});
