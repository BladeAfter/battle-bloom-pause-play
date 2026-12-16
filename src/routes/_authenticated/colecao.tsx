import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { CollectionPage } from "@/components/genetic/GeneticPages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/colecao")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Coleção genética • Mutant Garden" }, { name: "description", content: "Gerencie suas espécies e monte a equipe de batalha." }, { property: "og:title", content: "Coleção genética • Mutant Garden" }, { property: "og:description", content: "Seu herbário vivo de plantas mutantes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: CollectionPage,
});
