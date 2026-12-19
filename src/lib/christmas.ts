export const CHRISTMAS_OPENS = Date.parse("2026-12-01T00:00:00Z");
export const CHRISTMAS_CLOSES = Date.parse("2027-01-01T00:00:00Z");
const goals = [5, 10, 15, 20, 25];

// The amount is supplied only by the server's confirmed TON receipts.
export function christmasCollection(nano: string, now: number) {
  if (!/^\d+$/.test(nano)) throw Error("Collection unavailable");
  const total = BigInt(nano);
  return {
    nano,
    phase: now < CHRISTMAS_OPENS ? "preview" : now >= CHRISTMAS_CLOSES ? "closed" : "live",
    flowers: goals.filter(goal => total >= BigInt(goal) * 1000000000n),
  };
}