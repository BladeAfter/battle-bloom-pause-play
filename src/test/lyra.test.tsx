import { act } from "react";
import { createRoot } from "react-dom/client";
import { it, expect, vi } from "vitest";
import { LyraHelp } from "../components/LyraHelp";
import { chooseLanguage } from "../../.lovable/imports/mutant-garden/language";
const calls = vi.hoisted(() => ({ readGuideFn: vi.fn(), guideFn: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/guide.functions", () => calls);
it("reopens every topic without its target, changes language and survives network failures", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  calls.readGuideFn.mockRejectedValue(new Error("offline"));
  calls.guideFn.mockRejectedValue(new Error("offline"));
  const root = createRoot(document.createElement("div"));
  const click = async (selector: string) =>
    act(async () => document.querySelector<HTMLButtonElement>(selector)!.click());
  chooseLanguage("pt-BR");
  for (const topic of [
    "map",
    "lands",
    "raid",
    "clan",
    "tower",
    "arena",
    "archive",
    "garden",
    "patrol",
    "checkin",
    "wallet",
    "resources",
    "evolution",
  ] as const) {
    await act(async () => root.render(<LyraHelp key={topic} topic={topic} />));
    await click(".lyAsk");
    expect(document.querySelector(".lyAdvisor")?.textContent).toContain("Guia do Guardião");
    await click(".lyAdvisor button");
    expect(calls.guideFn).toHaveBeenLastCalledWith({ data: { op: "context", topic } });
  }
  chooseLanguage("en");
  const preview = vi.fn();
  await act(async () => root.render(<LyraHelp key="test" topic="raid" force preview={preview} />));
  expect(document.querySelector(".lyAdvisor")?.textContent).toContain("Guardian Guide");
  await click(".lyAdvisor button");
  expect(preview).toHaveBeenCalledOnce();
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});
