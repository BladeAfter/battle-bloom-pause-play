import {Wallet} from "@/components/genetic/Wallet";
import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { ShopPage } from "@/components/genetic/MorePages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/loja")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({
    meta: [
      { title: "Santuário da Gênese • Muta Bloom" },
      {
        name: "description",
        content: "Troque recursos conquistados no jogo por sementes e melhorias.",
      },
      { property: "og:title", content: "Santuário da Gênese • Muta Bloom" },
      { property: "og:description", content: "Invocações com Âmbar Vital." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: SanctuaryPage,
});

import { useCallback, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { genesisFn } from "@/lib/genetic.functions";
import { Sanctuary } from "../../../.lovable/imports/mutant-garden/sanctuary";

function SanctuaryPage() {
  const [resources, set] = useState(false);
  const [walletOpen,toggle]=useState(()=>window.location.hash==="#carteira");
  const navigate = useNavigate();
  const client = useQueryClient();
  const call = useServerFn(genesisFn);
  const invoke = useCallback(async (data: Parameters<typeof call>[0]['data']) => {
    const wallet = await call({ data });
    if (data.action === 'draw' || wallet.pending)
      void client.invalidateQueries({ queryKey: ['genetic-state'] });
    return wallet;
  }, [call, client]);
  if(walletOpen)return <Wallet close={()=>toggle(false)}/>;
  if (resources) return <ShopPage />;
  return (
    <Sanctuary
      walletPage={()=>toggle(true)}
      exit={() => navigate({ to: "/" })}
      collection={() => navigate({ to: "/colecao" })}
      extras={() => set(true)}
      invoke={invoke}
    />
  );
}
