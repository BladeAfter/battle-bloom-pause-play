export const BASE_ATTACK_SCALE = 18;
export const BASE_BOSS_ATTACK_SCALE = 24;
export const BASE_DEFENSE_INTERVAL = 2.4;

export function baseStats(level = 1) {
  const safeLevel = Math.max(1, Math.min(1000, Math.floor(level)));
  return {
    level: safeLevel,
    maxHp: 1000 + (safeLevel - 1) * 250,
    resistance: Math.min(0.45, (safeLevel - 1) * 0.03),
    defense: 8 + (safeLevel - 1) * 6,
  };
}

export function enemyBaseDamage(strength: number, boss: boolean, enraged = false) {
  return Math.round(strength * (boss ? BASE_BOSS_ATTACK_SCALE : BASE_ATTACK_SCALE) * (enraged ? 1.25 : 1));
}

export function enemyBaseInterval(kind: number) {
  return 1.15 + (kind % 3) * 0.15;
}
