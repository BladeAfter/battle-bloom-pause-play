import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { CollectionPage } from "@/components/genetic/GeneticPages";

vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/lib/genetic.functions", () => ({ updateDeckFn: vi.fn(), equipBioimplantFn: vi.fn() }));
vi.mock("@/components/genetic/GeneticShell", () => ({
  GeneticShell: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/genetic/Originals", () => ({ Originals: () => null }));
vi.mock("@tanstack/react-router", () => ({ Link: "a" }));

it("exibe somente espécies próprias e agrupa reservas sem perder acesso a elas", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const client = new QueryClient();
  const host = document.createElement("div");
  const root = createRoot(host);
  const plants = [0, 5, 0].map((species, i) => ({
    id: String(i),
    species,
    representative: i !== 2,
    rarity: 0,
    geneticStage: i,
    bioimplant: 0,
  }));
  const profile = { userId: "player", selectedDeck: [0, 5, 4], bioimplants: 0 };
  client.setQueryData(["genetic-state"], { profile, plants });
  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <CollectionPage />
        </QueryClientProvider>,
      ),
    );
    expect(host.querySelectorAll(".guardian")).toHaveLength(2);
    expect(host.querySelectorAll(".starterRoster .plant-portrait")).toHaveLength(2);
    expect(host.textContent).not.toMatch(/3D/);
    expect(host.querySelector(".copyWheel")?.textContent).toContain("1/2");
    await act(async () =>
      host.querySelector<HTMLButtonElement>(".copyWheel button:last-child")!.click(),
    );
    expect(host.querySelector(".copyWheel")?.textContent).toContain("2/2");
    expect(host.querySelector<HTMLButtonElement>(".joinTeam")!.disabled).toBe(true);
  } finally {
    await act(async () => root.unmount());
    client.clear();
    vi.unstubAllGlobals();
  }
});
