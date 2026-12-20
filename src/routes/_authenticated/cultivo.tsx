import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { CultivationPage } from "@/components/genetic/GeneticPages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/cultivo")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Auto Cultivation • Muta Bloom" }, { name: "description", content: "Claim the offline production tied to the last boss you defeated." }, { property: "og:title", content: "Auto Cultivation • Muta Bloom" }, { property: "og:description", content: "Safe Biocoin production for up to eight hours." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: CultivationPage,
});
