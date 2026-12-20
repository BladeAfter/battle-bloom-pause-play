import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { MetamorphosisPage } from "@/components/genetic/GeneticPages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/metamorfose")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Metamorphosis • Muta Bloom" }, { name: "description", content: "Evolve plants through five genetic stages." }, { property: "og:title", content: "Metamorphosis • Muta Bloom" }, { property: "og:description", content: "Develop new forms and abilities for your plants." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: MetamorphosisPage,
});
