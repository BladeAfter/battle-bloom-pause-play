import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { CultivationPage } from "@/components/genetic/GeneticPages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/cultivo")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Cultivo Automático • Mutant Garden" }, { name: "description", content: "Resgate a produção offline vinculada ao último chefe derrotado." }, { property: "og:title", content: "Cultivo Automático • Mutant Garden" }, { property: "og:description", content: "Produção segura de Biomoedas por até oito horas." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: CultivationPage,
});
