// 3x principal over 80 UTC days, split over the first ten verified wins each day.
export const DEPOSIT_REWARD_DAYS = 80;
export const DEPOSIT_REWARD_WINS = 10;
export const DEPOSIT_REWARD_MULTIPLIER = 3;
export function depositRewardStep(principal: bigint, steps: number): bigint {
  if (principal < 0n || !Number.isInteger(steps) || steps < 0 || steps >= 800) return 0n;
  const target = principal * BigInt(DEPOSIT_REWARD_MULTIPLIER);
  return target * BigInt(steps + 1) / 800n - target * BigInt(steps) / 800n;
}
