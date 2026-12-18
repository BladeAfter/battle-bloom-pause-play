import { z } from "zod";
import { languages } from "./mutabloom-language";
export const gamePreferencesSchema = z.object({
  quality: z.number().int().min(0).max(3),
  sound: z.boolean(),
  stage: z.number().int().min(0).max(100000),
  language: z.string().refine(value => languages.some(([code]) => code === value)),
});
export const gameDeckSchema = z.array(z.number().int().min(0).max(23)).min(2).max(6).refine(ids=>new Set(ids).size===ids.length,"Não repita espécies na equipe");
export const gameSaveSchema = z.object({
  preferences: gamePreferencesSchema,
  friends: z.array(z.object({ name: z.string().trim().min(1).max(24), ids: z.array(z.number().int().min(0).max(23)).min(2).max(6).refine(ids => new Set(ids).size === ids.length) })).max(50),
});
export function readGamePreferences(input: unknown, highestStage: number) {
  const parsed = gamePreferencesSchema.safeParse(input);
  const value = parsed.success ? parsed.data : {quality:1,sound:true,stage:0,language:"pt-BR"};
  return {...value, stage:Math.min(value.stage,highestStage)};
}
