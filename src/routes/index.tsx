import { pending, replayQueue } from "@/lib/pending-match";
import {lite} from "@/lib/graphics";
import phrases from "@/lib/mutabloom-locales.json";
import {guideFn} from "@/lib/guide.functions";
import {genesisFn} from "@/lib/genetic.functions";
import { Awakening, type Phase } from "@/components/Awakening";
import { christmasFn, financeFn } from "@/lib/finance.functions";
import {rewardFn} from "@/lib/economy.functions";
import { allianceFn,prepareInviteFn } from "@/lib/alliance.functions";
import { ambassadorFn } from "@/lib/ambassador.functions";
import { communityFn } from "@/lib/community.functions";
import { Wallet } from "@/components/genetic/Wallet";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { pulseFn } from "@/lib/exploration.functions";
import { connected, miniApp } from "@/lib/telegram";
import { frameRequest } from "@/lib/game-frame";
import {
  updateDeckFn,
  saveGameFn,
  welcomeGuardiansFn,
  getGardenFn,
  recordVictoryFn,
  identityFn,
  mutantFn,
  hybridLabFn,
} from "@/lib/genetic.functions";
import type { victoryInputSchema } from "@/lib/genetic";
import type { z } from "zod";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [{rel:"preload", as:"image", href:"/bloom/awakening.webp"}],
    meta: [
      { title: "Muta Bloom" },
      {
        name: "description",
        content: "Defend your garden, plant your team and face the infected in Muta Bloom.",
      },
      { property: "og:title", content: "Muta Bloom" },
      {
        property: "og:description",
        content: "EVOLVE. MUTATE. CONQUER.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const Exploration=lazy(()=>import("@/components/Exploration"));
function Index() {
  const [exploring,explore]=useState(false);
  const visited=useRef<number|null>(null);
  const [guideMode,setGuideMode]=useState<number|null>(null);
  const [daily,setDaily]=useState(false);
  // Old device-only progress is erased; the account on the server is the only source.
  useEffect(() => { try { localStorage.removeItem("mg1"); } catch { /* storage blocked */ } }, []);
  const christmas = useServerFn(christmasFn);
  const saveTeam = useServerFn(updateDeckFn);
  const [walletMode, show] = useState<"guest" | "event" | "guide" | null>(null);
  useEffect(()=>{frame.current?.contentDocument?.documentElement.toggleAttribute("data-covered",exploring||!!walletMode)},[exploring,walletMode]);
  const [progress, setProgress] = useState(1);
  const [phase, setPhase] = useState<Phase | null>("identify");
  const [attempt, setAttempt] = useState(0);
  const attached = useRef<Document | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const prepare=useServerFn(prepareInviteFn);
  const rewards=useServerFn(rewardFn);
  const alliance=useServerFn(allianceFn),ambassador=useServerFn(ambassadorFn),community=useServerFn(communityFn);
  const guide=useServerFn(guideFn);
  const sanctuary=useServerFn(genesisFn);
  const welcome=useServerFn(welcomeGuardiansFn);
  const saveGame = useServerFn(saveGameFn);
  const getState = useServerFn(getGardenFn);
  const pulse = useServerFn(pulseFn);
  const [online, setOnline] = useState(false);
  useEffect(() => {
    if (!online) return;
    const tick = () => { if (!document.hidden) void pulse().catch(() => undefined); };
    tick();
    const timer = window.setInterval(tick, 60000);
    return () => clearInterval(timer);
  }, [online, pulse]);
  const recordVictory = useServerFn(recordVictoryFn);
  const identity = useServerFn(identityFn);
  const mutants = useServerFn(mutantFn);
  const wallet = useServerFn(financeFn);
  const experiment = useServerFn(hybridLabFn);
  useEffect(() => {
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      void navigator.serviceWorker.register("/bloom-cache.js").catch(()=>{});
    // A cached iframe may finish before the parent hydrates.
    window.addEventListener("mutant-runtime-ready", connectGame);
    const doc=frame.current?.contentDocument;
    if (doc?.documentElement.dataset["runtime"] || doc?.readyState==="complete") connectGame();
    return ()=>window.removeEventListener("mutant-runtime-ready", connectGame);
  }, [attempt]);
  useEffect(() => {
    if (!phase || phase === "error" || phase === "telegram" || phase === "reveal") return;
    const watchdog = window.setTimeout(() => setPhase("error"), lite()?90000:30000);
    return () => clearTimeout(watchdog);
  }, [phase, attempt]);
  useEffect(() => {
    const shell = frame.current?.parentElement;
    if (!shell) return;
    const app = miniApp();
    const sync = () => {
      // Telegram can still report the expanded height after Android shrinks the WebView.
      const visible = window.visualViewport?.height || window.innerHeight;
      const telegram = app?.viewportHeight || app?.viewportStableHeight || visible;
      const height = Math.floor(Math.min(visible, window.innerHeight, telegram));
      if (height > 0) shell.style.height = height + "px";
      for (const side of ["top", "left", "right", "bottom"] as const) {
        const inset = (app?.safeAreaInset?.[side] ?? 0) + (app?.contentSafeAreaInset?.[side] ?? 0);
        shell.style.setProperty("--launch-" + side, "max(env(safe-area-inset-" + side + ",0px), " + inset + "px)");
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
    window.visualViewport?.addEventListener("resize", sync);
    window.addEventListener("pageshow", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      for (const event of events) app?.offEvent?.(event, sync);
      window.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("resize", sync);
      window.removeEventListener("pageshow", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  function connectGame() {
    const target = frame.current?.contentWindow;
    if (!target || target.location.href === "about:blank" || attached.current === target.document) return;
    const doc = target.document;
    attached.current = doc;
    function report(next: Phase, percent?: number) {
      if (frame.current?.contentDocument === doc) {
        if (percent !== undefined) setProgress(previous => Math.max(previous, percent));
        setPhase(previous => previous === null || previous === "reveal" ? previous : next);
      }
    }
    let owner = "";
    const submit = replayQueue(input => recordVictory(frameRequest(input)));
    Object.assign(target, {
      mutantCloud: {
        phrases,
        launch: report,
        guide:(data:Parameters<typeof guide>[0]["data"])=>guide(frameRequest(data)),
        odds:async()=> (await sanctuary({data:{action:"state",request:crypto.randomUUID(),count:1,slot:0}})).weights,
        guideMode:(m:number)=>{visited.current=null;setGuideMode(m);setDaily(false);explore(true)},
        explore:(checkin=false)=>{setGuideMode(null);setDaily(checkin);explore(true)},
        save: async (data: Parameters<typeof saveGame>[0]["data"]) => {
          const result=await saveGame(frameRequest(data));
          await queryClient.invalidateQueries({queryKey:["genetic-state"]});
          return result;
        },
        welcome:async()=>{await welcome();void queryClient.invalidateQueries({queryKey:["genetic-state"]})},
        rewards:async()=>{const state=await rewards({data:null});if(!state)throw Error("Inativo");return state},
        begin:(data:Parameters<typeof rewards>[0]["data"])=>rewards(frameRequest(data)),
        alliance:async (tier:number,offset:number)=>alliance({data:{tier,offset}}),
        ambassador:async (op:"verify"|"claim")=>{
          await connected();
          const result=await ambassador({data:{op,init:miniApp()?.initData??""}});
          if(result.credited) void queryClient.invalidateQueries({queryKey:["genetic-state"]});
          return result;
        },
        community:async (op:"state"|"claim")=>{
          await connected();
          const result=await community({data:op});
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
        saveTeam: async (deck:number[]) => { await connected(); await saveTeam(frameRequest({deck})); void queryClient.invalidateQueries({queryKey:["genetic-state"]}); },
        christmas: async () => { await connected(); return christmas(); },
        guideWallet:()=>show("guide"),
        previewWallet: () => show("guest"),
        eventWallet: () => show("event"),
        telegram: miniApp()?.initDataUnsafe?.user,
        identity: async (data: Parameters<typeof identity>[0]["data"]) => {
          const result = await identity(frameRequest(data));
          if (data) void queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
          return result;
        },
        mutants: async (data: Parameters<typeof mutants>[0]["data"]) => {
          const result = await mutants(frameRequest(data));
          if (data.action === "create")
            void queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
          return result;
        },
        amber: async () =>
          (
            await wallet({
              data: { op: "state", id: crypto.randomUUID(), offset: 0 },
            })
          ).av,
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
          report("identify", 3);
          if (!(await connected())) return null;
          report("sync", 25);
          try {
            let state = await getState();
            owner = state.profile.userId;
            const recovered: string[] = [];
            for (const match of pending(owner)) {
              try {
                await submit(owner,match);
                recovered.push(match.matchId);
              } catch { break; }
            }
            if (recovered.length) {
              state = await getState();
              void queryClient.invalidateQueries({queryKey:["genetic-state"]});
              void queryClient.invalidateQueries({queryKey:["genetic-leaderboard"]});
            }
            setOnline(true);
            return {...state,recovered};
          } catch {
            throw Error("garden-load");
          }
        },
        recordVictory: async (input: z.infer<typeof victoryInputSchema>) => {
          const result = await submit(owner,frameRequest(input).data);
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
        key={attempt}
        inert={phase !== null || exploring}
        ref={frame}
        title="Muta Bloom"
        src={"/mutant-garden.html"+(typeof window!=="undefined"&&window.location.hash==="#missions"?"#missions":"")}
        className="game-frame"
        allow="autoplay; fullscreen"
        allowFullScreen
        onLoad={connectGame}
      />
      {phase && <Awakening phase={phase} progress={progress} close={() => setPhase(null)} retry={() => {
        setPhase("identify");
        setProgress(1);
        setAttempt(n => n + 1);
      }} />}
      {exploring && <Suspense fallback={<div className="money">…</div>}><Exploration initialGuideMode={guideMode} onVisit={m=>{visited.current=m}} refreshBalances={()=>frame.current?.contentWindow?.dispatchEvent(new Event("mutant-cloud-ready"))} daily={daily} close={()=>{
        explore(false);
        if(guideMode===-1 && visited.current!==null)frame.current?.contentWindow?.dispatchEvent(new CustomEvent("guardian-visit",{detail:visited.current}))
      }}/></Suspense>}
      {walletMode && <Wallet guide={walletMode==="guide"} guest={walletMode==="guest"} close={() => {
        show(null);
        frame.current?.contentWindow?.dispatchEvent(new Event("wallet-closed"));
      }} />}
    </main>
  );
}
