import { queryOptions } from "@tanstack/react-query";
import { getGeneticStateFn, getLeaderboardFn } from "./genetic.functions";

export const geneticStateQuery = () => queryOptions({
  queryKey: ["genetic-state"],
  queryFn: () => getGeneticStateFn(),
  staleTime: 15_000,
});

export const leaderboardQuery = () => queryOptions({
  queryKey: ["genetic-leaderboard"],
  queryFn: () => getLeaderboardFn(),
  staleTime: 30_000,
});
