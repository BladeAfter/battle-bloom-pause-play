import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { BasePage } from "@/components/genetic/BasePage";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/base")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Defesa da base • Mutant Garden" }, { name: "description", content: "Aumente a vida, a resistência e a defesa automática da sua casa." }, { property: "og:title", content: "Defesa da base • Mutant Garden" }, { property: "og:description", content: "Use recursos da campanha e do cultivo para fortalecer sua casa." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: BasePage,
});
