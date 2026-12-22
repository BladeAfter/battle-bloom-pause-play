import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { gardenRpc } from "./garden-rpc.server";
import type { Db } from "./genetic.server";

const count = z.number().int().nonnegative();
const percent = z.number().min(0).max(100).nullable();
const metrics = z.object({
  cohort: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entries: count.positive(),
  loaded: count,
  battles: count,
  planted: count,
  first_wins: count,
  stage_two: count,
  typical_load_ms: count.nullable(),
  d1_pct: percent,
  d3_pct: percent,
  d7_pct: percent,
});

type SessionDay = Pick<
  Database["public"]["Views"]["bloom_retention"]["Row"],
  "d" | "n" | "players" | "returning_players"
>;
type Day = Pick<z.infer<typeof metrics>, "cohort" | "entries" | "d1_pct" | "d3_pct" | "d7_pct"> & {
  steps: Pick<
    z.infer<typeof metrics>,
    "loaded" | "battles" | "planted" | "first_wins" | "stage_two" | "typical_load_ms"
  > | null;
};
export type RetentionReport = { source: "profiles" | "sessions"; days: Day[] };

// The existing view splits players by session length and repeats the denominator
// for each return day. Sum counts per day before calculating each percentage.
export function sessionDays(rows: SessionDay[]): Day[] {
  const groups = new Map<string, Map<number, { players: number; returns: number }>>();
  for (const row of rows) {
    const { d, n, players, returning_players: returns } = row;
    if (!d || (n !== 1 && n !== 7) || !players || returns == null) continue;
    const days = groups.get(d) ?? new Map<number, { players: number; returns: number }>();
    const total = days.get(n) ?? { players: 0, returns: 0 };
    total.players += players;
    total.returns += returns;
    days.set(n, total);
    groups.set(d, days);
  }
  return Array.from(groups, ([cohort, days]) => {
    const rate = (n: number) => {
      const data = days.get(n);
      return data ? (100 * data.returns) / data.players : null;
    };
    return {
      cohort,
      entries: (days.get(1) ?? days.get(7))!.players,
      d1_pct: rate(1),
      d3_pct: null,
      d7_pct: rate(7),
      steps: null,
    };
  }).sort((a, b) => b.cohort.localeCompare(a.cohort));
}

export async function retentionReport(db: Db, userId: string): Promise<RetentionReport> {
  const { data: allowed, error: denied } = await db.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (denied || allowed !== true) throw Error("Acesso administrativo necessário");
  const since = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  try {
    const raw = await gardenRpc<unknown>("guardian_retention", { since_day: since });
    const days = metrics
      .array()
      .parse(raw)
      .map(({ cohort, entries, d1_pct, d3_pct, d7_pct, ...steps }) => ({
        cohort,
        entries,
        d1_pct,
        d3_pct,
        d7_pct,
        steps,
      }));
    return { source: "profiles", days };
  } catch (error) {
    if (!(error instanceof Error && error.cause === "PGRST202")) throw error;
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("bloom_retention")
    .select("d,n,players,returning_players")
    .gte("d", since)
    .in("n", [1, 7]);
  if (error) throw Error("Retenção indisponível");
  return { source: "sessions", days: sessionDays(data) };
}
