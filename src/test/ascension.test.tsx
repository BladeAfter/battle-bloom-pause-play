import {chooseLanguage,locale} from "../../.lovable/imports/mutant-garden/language";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { Ascension } from "@/components/genetic/Ascension";
import type { GeneticState } from "@/lib/genetic";
const rpc = vi.hoisted(() => vi.fn(async () => ({ id: "new" })));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => rpc }));
vi.mock("@/lib/genetic.functions", () => ({ ascendFn: rpc }));
it("confirma três exemplares elegíveis e mantém o maior nível", async () => {
  const previous = locale();
  chooseLanguage("pt-BR");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const plants = [0, 1, 3, 4, 2].map((geneticStage, n) => ({
    id: "p" + n,
    species: 0,
    rarity: 2,
    bioimplant: 0,
    geneticStage,
    locked: n === 3,
    representative: n === 4,
  }));
  const state = { ascensionReady: true, profile: { selectedDeck: [0] }, plants } as GeneticState;
  const show = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <Ascension state={state} plant={plants[0]!} refresh={async () => {}} close={() => {}} />
        </QueryClientProvider>,
      ),
    );
    const click = async (label: string) =>
      act(async () =>
        Array.from(host.querySelectorAll("button"))
          .find((b) => b.textContent?.includes(label))!
          .click(),
      );
    expect(host.querySelectorAll(".fusion-list button")).toHaveLength(3);
    await click("#2");
    await click("#3");
    await click("Revisar fusão");
    expect(rpc).not.toHaveBeenCalled();
    await click("Cancelar");
    expect(rpc).not.toHaveBeenCalled();
    await click("Revisar fusão");
    await click("Consumir 3");
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ ids: ["p0", "p1", "p2"], action: "fuse" }) }),
      expect.anything(),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(host.textContent).toContain("Nível 4");
  } finally {
    chooseLanguage(previous);
    await act(async () => root.unmount());
    host.remove();
    HTMLDialogElement.prototype.showModal = show;
    vi.unstubAllGlobals();
  }
});
