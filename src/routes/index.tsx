import { christmasFn } from "@/lib/finance.functions";
import {rewardFn} from "@/lib/economy.functions";
import { allianceFn,prepareInviteFn } from "@/lib/alliance.functions";
import { ambassadorFn } from "@/lib/ambassador.functions";
import { Wallet } from "@/components/genetic/Wallet";
import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { connected, miniApp } from "@/lib/telegram";
import {
  updateDeckFn,
  saveGameFn,
  welcomeGuardiansFn,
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
      { title: "Muta Bloom" },
      {
        name: "description",
        content: "Defenda seu jardim, plante sua equipe e enfrente os infectados em Muta Bloom.",
      },
      { property: "og:title", content: "Muta Bloom" },
      {
        property: "og:description",
        content: "EVOLUA. SOFRA MUTAÇÕES. CONQUISTE.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const christmas = useServerFn(christmasFn);
  const saveTeam = useServerFn(updateDeckFn);
  const [walletMode, show] = useState<"guest" | "event" | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const prepare=useServerFn(prepareInviteFn);
  const rewards=useServerFn(rewardFn);
  const alliance=useServerFn(allianceFn),ambassador=useServerFn(ambassadorFn);
  const welcome=useServerFn(welcomeGuardiansFn);
  const saveGame = useServerFn(saveGameFn);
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
        save: async (data: Parameters<typeof saveGame>[0]["data"]) => {
          const result=await saveGame({data});
          await queryClient.invalidateQueries({queryKey:["genetic-state"]});
          return result;
        },
        welcome:async()=>{await welcome();void queryClient.invalidateQueries({queryKey:["genetic-state"]})},
        rewards:async()=>{const state=await rewards({data:null});if(!state)throw Error("Inactive");return state},
        begin:(data:Parameters<typeof rewards>[0]["data"])=>rewards({data}),
        alliance:async (tier:number,offset:number)=>{await connected();return alliance({data:{tier,offset}})},
        ambassador:async (op:"verify"|"claim")=>{
          await connected();
          const result=await ambassador({data:{op,init:miniApp()?.initData??""}});
          if(result.credited) void queryClient.invalidateQueries({queryKey:["genetic-state"]});
          return result;
        },
        shareInvite:async(language:string)=>{
          const app=miniApp();
          if(!app?.shareMessage||!app.isVersionAtLeast?.("8.0"))return false;
          const id=await prepare({data:language});
          if(!id)return false;
          app.shareMessage(id);return true;
        },
        telegramLink:(url:string)=>{
          const app=miniApp();
          if(app?.openTelegramLink)app.openTelegramLink(url);
          else window.open(url,"_blank","noopener,noreferrer");
        },
        saveTeam: async (deck:number[]) => { await connected(); await saveTeam({ data:{deck} }); void queryClient.invalidateQueries({queryKey:["genetic-state"]}); },
        christmas: async () => { await connected(); return christmas(); },
        previewWallet: () => show("guest"),
        eventWallet: () => show("event"),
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
            | "/auth"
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
        title="Muta Bloom"
        src={"/mutant-garden.html"+(typeof window!=="undefined"&&window.location.hash==="#missions"?"#missions":"")}
        className="game-frame"
        allow="autoplay; fullscreen"
        allowFullScreen
        onLoad={connectGame}
      />
      {walletMode && <Wallet guest={walletMode==="guest"} close={() => {
        show(null);
        frame.current?.contentWindow?.dispatchEvent(new Event("wallet-closed"));
      }} />}
    </main>
  );
}
