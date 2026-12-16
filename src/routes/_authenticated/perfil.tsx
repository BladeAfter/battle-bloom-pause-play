import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { ProfilePage } from "@/components/genetic/GeneticPages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/perfil")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Meu perfil • Mutant Garden" }, { name: "description", content: "Personalize apelido e avatar do seu guardião." }, { property: "og:title", content: "Meu perfil • Mutant Garden" }, { property: "og:description", content: "Sua identidade no laboratório genético." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: ProfilePage,
});
