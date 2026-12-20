import { z } from "zod";
import { languages } from "./mutabloom-language";
export const gamePreferencesSchema = z.object({
  quality: z.number().int().min(0).max(3),
  sound: z.boolean(),
  stage: z.number().int().min(0).max(100000),
  language: z.string().refine(value => languages.some(([code]) => code === value)),
});
export const gameSaveSchema = z.object({
  preferences: gamePreferencesSchema,
  friends: z.array(z.object({ name: z.string().trim().min(1).max(24), ids: z.array(z.number().int().min(0).max(23)).min(2).max(6).refine(ids => new Set(ids).size === ids.length) })).max(50),
});
export function readGamePreferences(input: unknown, highestStage: number) {
  const parsed = gamePreferencesSchema.extend({
    selectedAtLevel: z.number().int().nonnegative().optional(),
  }).safeParse(input);
  const value = parsed.success ? parsed.data : {quality:1,sound:true,stage:0,language:"en"};
  // Legacy defaults selected stage zero permanently, even after a verified win.
  // A deliberate replay stays selected only while the unlock level is unchanged.
  const selectedAt = parsed.success ? parsed.data.selectedAtLevel : undefined;
  const advanced = selectedAt == null ? value.stage === 0 : selectedAt !== highestStage;
  return { quality: value.quality, sound: value.sound, language: value.language,
    stage: advanced ? highestStage : Math.min(value.stage, highestStage) };
}
