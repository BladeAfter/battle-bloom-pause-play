import { queryOptions } from "@tanstack/react-query";
import { getGeneticStateFn, getLeaderboardFn } from "./genetic.functions";

export const geneticStateQuery = () => queryOptions({
  queryKey: ["genetic-state"],
  queryFn: () => getGeneticStateFn(),
  staleTime: 15_000,
});

export const leaderboardQuery = () => queryOptions({
  queryKey: ["genetic-leaderboard", "verified-v1"],
  queryFn: () => getLeaderboardFn(),
  staleTime: 0,
});
