import { Wallet } from "@/components/genetic/Wallet";
import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { connected, miniApp } from "@/lib/telegram";
import {
  getGeneticStateFn,
  recordVictoryFn,
  genesisFn,
  identityFn,
  mutantFn,
  hybridLabFn,
} from "@/lib/genetic.functions";
import type { victoryInputSchema } from "@/lib/genetic";
import type { z } from "zod";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mutant Garden • The Last Harvest" },
      {
        name: "description",
        content: "Defenda seu jardim, plante sua equipe e enfrente os infectados em Mutant Garden.",
      },
      { property: "og:title", content: "Mutant Garden • The Last Harvest" },
      {
        property: "og:description",
        content: "O jardim dos sobreviventes espera por você. Jogue a edição solo original.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [showWallet, show] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const getState = useServerFn(getGeneticStateFn);
  const recordVictory = useServerFn(recordVictoryFn);
  const identity = useServerFn(identityFn);
  const mutants = useServerFn(mutantFn);
  const wallet = useServerFn(genesisFn);
  const experiment = useServerFn(hybridLabFn);
  useEffect(() => {
    connectGame();
  }, []);
  useEffect(() => {
    const shell = frame.current?.parentElement;
    if (!shell) return;
    const app = miniApp();
    const sync = () => {
      shell.style.height = app?.viewportStableHeight ? app.viewportStableHeight + "px" : "100dvh";
      for (const side of ["top", "left", "right", "bottom"] as const) {
        const inset = (app?.safeAreaInset?.[side] ?? 0) + (app?.contentSafeAreaInset?.[side] ?? 0);
        shell.style.setProperty(
          "padding-" + side,
          "max(env(safe-area-inset-" + side + ",0px), " + inset + "px)",
        );
      }
    };
    const events = [
      "viewportChanged",
      "safeAreaChanged",
      "contentSafeAreaChanged",
      "fullscreenChanged",
    ];
    sync();
    for (const event of events) app?.onEvent?.(event, sync);
    window.addEventListener("resize", sync);
    return () => {
      for (const event of events) app?.offEvent?.(event, sync);
      window.removeEventListener("resize", sync);
    };
  }, []);
  function connectGame() {
    const target = frame.current?.contentWindow;
    if (!target) return;
    Object.assign(target, {
      mutantCloud: {
        previewWallet: () => show(true),
        telegram: miniApp()?.initDataUnsafe?.user,
        identity: async (data: Parameters<typeof identity>[0]["data"]) => {
          const result = await identity({ data });
          if (data) void queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
          return result;
        },
        mutants: async (data: Parameters<typeof mutants>[0]["data"]) => {
          const result = await mutants({ data });
          if (data.action === "create")
            void queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
          return result;
        },
        amber: async () =>
          (
            await wallet({
              data: { action: "state", request: crypto.randomUUID(), slot: 0, count: 1 },
            })
          ).balance,
        experiment: async (
          action: "list" | "start" | "ack",
          a: number,
          b: number,
          base: number,
        ) => {
          const result = await experiment({ data: { action, a, b, base } });
          if (action === "start")
            await queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
          return result;
        },
        getState: async () => {
          return (await connected()) ? getState() : null;
        },
        recordVictory: async (input: z.infer<typeof victoryInputSchema>) => {
          const result = await recordVictory({ data: input });
          await queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
          await queryClient.invalidateQueries({ queryKey: ["genetic-leaderboard"] });
          return result;
        },
        go: (
          path:
            | "/loja#carteira"
            | "/perfil"
            | "/loja"
            | "/missoes"
            | "/incubacao"
            | "/colecao"
            | "/metamorfose"
            | "/cultivo"
            | "/base",
        ) =>
          path === "/loja#carteira"
            ? navigate({ to: "/loja", hash: "carteira" })
            : navigate({ to: path }),
      },
    });
    target.dispatchEvent(new Event("mutant-cloud-ready"));
  }
  return (
    <main className="game-shell">
      <iframe
        ref={frame}
        title="Mutant Garden — The Last Harvest"
        src="/mutant-garden.html"
        className="game-frame"
        allow="autoplay; fullscreen"
        allowFullScreen
        onLoad={connectGame}
      />
      {showWallet && <Wallet guest close={() => show(false)} />}
    </main>
  );
}
