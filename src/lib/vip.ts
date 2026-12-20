export const vipGoals = [5, 10, 20, 35, 50] as const;
export function vipProgress(total: bigint, unit: "TON" | "GRAM") {
  const level = vipGoals.filter((goal) => total >= BigInt(goal) * 1000000000n).length;
  const next = vipGoals[level];
  return {
    level,
    unit,
    total: total.toString(),
    next: next ?? null,
    percent: next ? Number((total * 10000n) / (BigInt(next) * 1000000000n)) / 100 : 100,
  };
}
export type Vip = ReturnType<typeof vipProgress>;
export function automaticAction(
  level: number,
  patrol?: { stage: number; started: string | null; cycles: number },
) {
  if (level < 1 || !patrol?.stage) return null;
  if (!patrol.started) return "patrol";
  return patrol.cycles > 0 ? "return_afk" : null;
}
