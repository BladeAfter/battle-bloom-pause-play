import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { IncubationPage } from "@/components/genetic/GeneticPages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/incubacao")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Invocação de Sementes • Mutant Garden" }, { name: "description", content: "Invoque sementes e descubra novas espécies genéticas." }, { property: "og:title", content: "Invocação de Sementes • Mutant Garden" }, { property: "og:description", content: "Descubra plantas em sete classificações genéticas." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: IncubationPage,
});
