import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { ShopPage } from "@/components/genetic/MorePages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/loja")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Loja genética • Mutant Garden" }, { name: "description", content: "Troque recursos conquistados no jogo por sementes e melhorias." }, { property: "og:title", content: "Loja genética • Mutant Garden" }, { property: "og:description", content: "Uma loja sem dinheiro real, movida pela sua campanha." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: ShopPage,
});
