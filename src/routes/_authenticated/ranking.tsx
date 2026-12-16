import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery, leaderboardQuery } from "@/lib/genetic-query";
import { RankingPage } from "@/components/genetic/MorePages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/ranking")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(geneticStateQuery());
    await context.queryClient.ensureQueryData(leaderboardQuery());
  },
  head: () => ({ meta: [{ title: "Ranking • Mutant Garden" }, { name: "description", content: "Compare o progresso de campanha dos guardiões." }, { property: "og:title", content: "Ranking • Mutant Garden" }, { property: "og:description", content: "Os guardiões mais avançados da última colheita." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: RankingPage,
});
