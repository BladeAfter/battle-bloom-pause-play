// EP per flower per 24 hours. These values are independent of draw weights.
export const flowerDailyEP = {
  Silvestre: 80,
  Desperta: 100,
  Vibrante: 125,
  Ancestral: 200,
  Primordial: 250,
  Astral: 400,
  Eterna: 400,
} as const;

export type Mining = {
  daily: number;
  flowers: Record<string, { daily: number; fragments: number }>;
};
// Cloud sends percentages, older servers send basis points. Never normalize a malformed table.
export function drawWeights(weights?: number[], probabilities?: number[]) {
  const points = probabilities?.map((p) => Math.round(p * 100)) ?? weights;
  return points?.length === 7 &&
    points.every((x) => Number.isSafeInteger(x) && x >= 0) &&
    points.reduce((a, b) => a + b, 0) === 10000
    ? points
    : undefined;
}
