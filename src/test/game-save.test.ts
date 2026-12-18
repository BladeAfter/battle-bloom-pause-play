import {describe,it,expect} from "vitest";
import {gameSaveSchema,gameDeckSchema,readGamePreferences} from "@/lib/game-save";
const preferences={quality:2,sound:false,stage:8,language:"pt-BR"};
describe("salvamento na conta",()=>{
 it("não aceita DNA ou saldo enviados como preferências",()=>{
  const result=gameSaveSchema.parse({preferences,friends:[],dna:999999});
  expect(result).not.toHaveProperty("dna");
 });
 it("não desbloqueia fases por preferências",()=>expect(readGamePreferences(preferences,3).stage).toBe(3));
 it("preserva qualidade, som e idioma",()=>expect(readGamePreferences(preferences,10)).toEqual(preferences));
 it("aceita equipes de duas a seis espécies",()=>{expect(gameDeckSchema.parse([0,5])).toEqual([0,5]);expect(()=>gameDeckSchema.parse([0])).toThrow();expect(()=>gameDeckSchema.parse([0,1,2,3,4,5,6])).toThrow();expect(()=>gameDeckSchema.parse([0,0])).toThrow();});
 it("não aceita equipes duplicadas nos amigos",()=>expect(()=>gameSaveSchema.parse({preferences,friends:[{name:"Ana",ids:[0,0]}]})).toThrow());
});
