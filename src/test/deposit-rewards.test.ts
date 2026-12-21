import { describe, expect, it } from 'vitest';
import { depositRewardStep } from '@/lib/deposit-rewards';
describe('EP por depósito confirmado', () => {
  it('entrega 3x de 1 TON em 80 dias com dez vitórias diárias', () => {
    let paid = 0n;
    for (let day = 0; day < 80; day++) {
      let daily = 0n;
      for (let win = 0; win < 10; win++) daily += depositRewardStep(10000n, day * 10 + win);
      expect(daily).toBe(375n);
      paid += daily;
    }
    expect(paid).toBe(30000n);
  });
  it('não perde frações e não excede a meta após 800 parcelas', () => {
    const sum = Array.from({ length: 800 }, (_, i) => depositRewardStep(1n, i)).reduce((a, b) => a + b, 0n);
    expect(sum).toBe(3n);
    expect(depositRewardStep(10000n, 800)).toBe(0n);
  });
  it('sem depósito não há EP e o cálculo depende do depósito individual', () => {
    expect(depositRewardStep(0n, 0)).toBe(0n);
    expect(depositRewardStep(20000n, 0)).toBe(75n);
    expect(depositRewardStep(10000n, 0)).toBe(37n);
  });
});
