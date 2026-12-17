import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { MetamorphosisPage } from "@/components/genetic/GeneticPages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/metamorfose")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Metamorfose • Muta Bloom" }, { name: "description", content: "Evolua plantas por cinco estágios genéticos." }, { property: "og:title", content: "Metamorfose • Muta Bloom" }, { property: "og:description", content: "Desenvolva novas formas e habilidades para suas plantas." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: MetamorphosisPage,
});
