import { expect, it } from "vitest";
import { vipGoals, vipProgress, automaticAction } from "@/lib/vip";
it("usa o total confirmado sem arredondar frações", () => {
  vipGoals.forEach((n, i) => {
    const total = BigInt(n) * 1000000000n;
    expect(vipProgress(total - 1n, "TON").level).toBe(i);
    expect(vipProgress(total, "GRAM").level).toBe(i + 1);
  });
});
it("automatiza apenas ciclos válidos da patrulha", () => {
  const p = { stage: 1, started: null, cycles: 0 };
  expect(automaticAction(0, p)).toBeNull();
  expect(automaticAction(1, { ...p, stage: 0 })).toBeNull();
  expect(automaticAction(1, p)).toBe("patrol");
  expect(automaticAction(5, { ...p, started: "now" })).toBeNull();
  expect(automaticAction(1, { ...p, started: "yesterday", cycles: 4 })).toBe("return_afk");
});
