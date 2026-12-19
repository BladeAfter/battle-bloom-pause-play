import { describe, expect, it } from "vitest";
import { CHRISTMAS_CLOSES, CHRISTMAS_OPENS, christmasCollection } from "../lib/christmas";

describe("Natal em Flor", () => {
  it("starts December 1 UTC and closes January 1 UTC", () => {
    expect(christmasCollection("0", CHRISTMAS_OPENS - 1).phase).toBe("preview");
    expect(christmasCollection("0", CHRISTMAS_OPENS).phase).toBe("live");
    expect(christmasCollection("0", CHRISTMAS_CLOSES - 1).phase).toBe("live");
    expect(christmasCollection("0", CHRISTMAS_CLOSES).phase).toBe("closed");
  });
  it("unlocks exactly the reached 5, 10, 15, 20 and 25 TON goals", () => {
    for (const goal of [5, 10, 15, 20, 25]) {
      const threshold = BigInt(goal) * 1000000000n;
      expect(christmasCollection(String(threshold - 1n), CHRISTMAS_OPENS).flowers).not.toContain(goal);
      expect(christmasCollection(String(threshold), CHRISTMAS_OPENS).flowers).toContain(goal);
    }
    expect(christmasCollection("25000000000", CHRISTMAS_OPENS).flowers).toEqual([5,10,15,20,25]);
  });
  it("keeps earned flowers after the event without resetting the total", () => {
    expect(christmasCollection("15000000000", CHRISTMAS_CLOSES)).toEqual({
      nano: "15000000000", phase: "closed", flowers: [5,10,15],
    });
  });
  it("shows genuine zero as an empty collection and rejects invalid totals", () => {
    expect(christmasCollection("0", CHRISTMAS_OPENS).flowers).toEqual([]);
    expect(() => christmasCollection("-1", CHRISTMAS_OPENS)).toThrow();
    expect(() => christmasCollection("invalid", CHRISTMAS_OPENS)).toThrow();
  });
});