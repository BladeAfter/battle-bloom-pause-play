import { createFileRoute } from "@tanstack/react-router";
import { geneticStateQuery, leaderboardQuery } from "@/lib/genetic-query";
import { RankingPage } from "@/components/genetic/MorePages";
import { GeneticError, GeneticNotFound } from "@/components/genetic/RouteStates";

export const Route = createFileRoute("/_authenticated/ranking")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(geneticStateQuery());
    await context.queryClient.ensureQueryData(leaderboardQuery());
  },
  head: () => ({ meta: [{ title: "Ranking • Muta Bloom" }, { name: "description", content: "Compare the guardians' campaign progress." }, { property: "og:title", content: "Ranking • Muta Bloom" }, { property: "og:description", content: "The most advanced guardians of the last harvest." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: GeneticError,
  notFoundComponent: GeneticNotFound,
  component: RankingPage,
});
