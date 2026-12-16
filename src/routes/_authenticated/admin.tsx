import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery } from "@/lib/genetic-query";
import { AdminPage } from "@/components/genetic/MorePages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/admin")({
  loader: ({ context }) => context.queryClient.ensureQueryData(geneticStateQuery()),
  head: () => ({ meta: [{ title: "Administração • Mutant Garden" }, { name: "description", content: "Balanceamento protegido de probabilidades, dificuldade e produção." }, { property: "og:title", content: "Administração • Mutant Garden" }, { property: "og:description", content: "Controle administrativo da progressão genética." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: AdminPage,
});
