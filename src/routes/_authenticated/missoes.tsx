import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { MissionsPage } from "@/components/genetic/MorePages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/missoes")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Missões genéticas • Mutant Garden" }, { name: "description", content: "Acompanhe objetivos reais de coleção, evolução e campanha." }, { property: "og:title", content: "Missões genéticas • Mutant Garden" }, { property: "og:description", content: "Seu diário de progresso genético." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: MissionsPage,
});
