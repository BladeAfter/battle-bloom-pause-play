import { useEffect, useRef } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { connected } from "@/lib/telegram";
import { getGeneticStateFn, recordVictoryFn, hybridLabFn } from "@/lib/genetic.functions";
import type { victoryInputSchema } from "@/lib/genetic";
import type { z } from "zod";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mutant Garden • The Last Harvest" },
      { name: "description", content: "Defenda seu jardim, plante sua equipe e enfrente os infectados em Mutant Garden." },
      { property: "og:title", content: "Mutant Garden • The Last Harvest" },
      { property: "og:description", content: "O jardim dos sobreviventes espera por você. Jogue a edição solo original." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const frame = useRef<HTMLIFrameElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const getState = useServerFn(getGeneticStateFn);
  const recordVictory = useServerFn(recordVictoryFn);
  const experiment = useServerFn(hybridLabFn);
  useEffect(() => { connectGame(); }, []);
  function connectGame() {
    const target = frame.current?.contentWindow;
    if (!target) return;
    Object.assign(target, {
      mutantCloud: {
        experiment:async(action:"list"|"start"|"ack",a:number,b:number,base:number)=>{
          const result=await experiment({data:{action,a,b,base}});
          if(action==="start")await queryClient.invalidateQueries({queryKey:["genetic-state"]});
          return result;
        },
        getState: async () => {
          return await connected() ? getState() : null;
        },
        recordVictory: async (input: z.infer<typeof victoryInputSchema>) => {
          const result = await recordVictory({ data: input });
          await queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
          await queryClient.invalidateQueries({ queryKey: ["genetic-leaderboard"] });
          return result;
        },
        go: (path: "/perfil" | "/loja" | "/missoes" | "/incubacao" | "/colecao" | "/metamorfose" | "/cultivo" | "/base") => navigate({ to: path }),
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
    </main>
  );
}
