import {describe,it,expect} from "vitest";
import {gameSaveSchema,readGamePreferences} from "@/lib/game-save";
const preferences={quality:2,sound:false,stage:8,language:"pt-BR"};
describe("salvamento na conta",()=>{
 it("inicia em inglês quando a conta ainda não tem preferências válidas",()=>{
  for(const input of [null,undefined,{}, {language:"unknown"}]){
   expect(readGamePreferences(input,0).language).toBe("en");
  }
 });
 it("não aceita DNA ou saldo enviados como preferências",()=>{
  const result=gameSaveSchema.parse({preferences,friends:[],dna:999999});
  expect(result).not.toHaveProperty("dna");
 });
 it("não desbloqueia fases por preferências",()=>expect(readGamePreferences(preferences,3).stage).toBe(3));
 it("preserva qualidade, som e idioma",()=>expect(readGamePreferences(preferences,10)).toEqual(preferences));
 it("não aceita equipes duplicadas nos amigos",()=>expect(()=>gameSaveSchema.parse({preferences,friends:[{name:"Ana",ids:[0,0]}]})).toThrow());
});

it("abre a próxima fase confirmada mesmo com a preferência antiga no estágio 1",()=>{
  expect(readGamePreferences({...preferences,stage:0},1).stage).toBe(1);
  expect(readGamePreferences({...preferences,stage:0},6).stage).toBe(6);
  expect(readGamePreferences({...preferences,stage:1,selectedAtLevel:1},2).stage).toBe(2);
});
it("permite rejogar uma fase por escolha sem liberar fases bloqueadas",()=>{
  expect(readGamePreferences({...preferences,stage:0,selectedAtLevel:5},5).stage).toBe(0);
  expect(readGamePreferences({...preferences,stage:12,selectedAtLevel:2},2).stage).toBe(2);
});
