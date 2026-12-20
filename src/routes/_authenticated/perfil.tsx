import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { ProfilePage } from "@/components/genetic/GeneticPages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/perfil")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "My Profile • Muta Bloom" }, { name: "description", content: "Customize your guardian's nickname and avatar." }, { property: "og:title", content: "My Profile • Muta Bloom" }, { property: "og:description", content: "Your identity in the genetic lab." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: ProfilePage,
});
