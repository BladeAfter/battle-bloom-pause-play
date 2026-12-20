import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { BasePage } from "@/components/genetic/BasePage";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/base")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Base Defense • Muta Bloom" }, { name: "description", content: "Increase your house's health, resistance and automatic defense." }, { property: "og:title", content: "Base Defense • Muta Bloom" }, { property: "og:description", content: "Use campaign and cultivation resources to strengthen your house." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: BasePage,
});
