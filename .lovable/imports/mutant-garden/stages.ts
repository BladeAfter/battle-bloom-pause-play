export const biomes = [
  "Jardim Abandonado",
  "Floresta Contaminada",
  "Pântano Venenoso",
  "Laboratório Subterrâneo",
  "Deserto Radioativo",
  "Região Congelada",
  "Território Vulcânico",
  "Cidade Pós-Apocalíptica",
  "Floresta Bioluminescente",
  "Dimensão Corrompida",
];
export const alphaNames = [
  "Zumbi Colossal",
  "Devorador Tóxico",
  "Carniçal Glacial",
  "Titã Radioativo",
  "Abominação Vulcânica",
  "Parasita Gigante",
  "Colosso Mecânico",
  "Imperador Infectado",
  "Devorador Dimensional",
  "Origem da Infecção",
];
export type StageRules = { healthPerStage: number; baseEnemies: number };
export const defaultRules: StageRules = { healthPerStage: 0.12, baseEnemies: 45 };
// One center lane, five real targets. Replays use the normal campaign schedule.
export const firstWave = [1, 7, 13, 18, 23] as const;
export function getStageConfig(stage: number, rules: StageRules = defaultRules) {
  const safeStage = Math.max(0, Math.floor(stage));
  const sector = Math.floor(safeStage / 10);
  const alpha = safeStage % 10 === 9;
  return {
    stage: safeStage,
    sector,
    environment: sector % 10,
    biome: safeStage < 3 ? safeStage : sector % 3,
    night: safeStage === 1 || sector === 1 || sector === 8,
    title: safeStage < 3
      ? ["Jardim dos Sobreviventes", "Bosque da Meia-Noite", "Serra Congelada"][safeStage]!
      : `${biomes[sector % 10]} · Setor ${sector + 1}`,
    enemyCount: Math.min(
      90,
      rules.baseEnemies + (safeStage < 3 ? safeStage * 10 : 10 + Math.min(25, safeStage - 2) + sector * 2),
    ),
    enemyScale: Math.min(4.2, 1 + rules.healthPerStage * Math.min(20, safeStage) + rules.healthPerStage * 0.08 * Math.max(0, safeStage - 20)),
    alpha,
    alphaIndex: alpha ? sector % 10 : -1,
    alphaName: alpha ? alphaNames[sector % 10]! : "",
  };
}
