import { it, expect, afterEach } from "vitest";
import { graphics, applyGraphics, needsLite, lite } from "../lib/graphics";
afterEach(() => {
  localStorage.removeItem("mutabloom.graphics.v1");
  delete document.documentElement.dataset["quality"];
});
it("detects limited memory, bandwidth and CPU independently", () => {
  for (const device of [
    { deviceMemory: 2 },
    { hardwareConcurrency: 4 },
    { connection: { effectiveType: "2g" } },
    { connection: { saveData: true } },
    { connection: { downlink: 0.7 } },
  ])
    expect(needsLite(device)).toBe(true);
  expect(needsLite({ hardwareConcurrency: 8, deviceMemory: 8 })).toBe(false);
});
it("keeps explicit low and high selections across reloads and modes", () => {
  applyGraphics(0, true);
  expect(graphics(3)).toBe(0);
  expect(lite()).toBe(true);
  applyGraphics(2, true);
  expect(graphics(0)).toBe(2);
  expect(lite()).toBe(false);
});
