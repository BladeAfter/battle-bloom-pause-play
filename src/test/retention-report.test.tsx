import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { retentionReport, sessionDays } from "../lib/retention-report.server";
import { RetentionResults } from "../components/genetic/RetentionReport";
import type { Db } from "../lib/genetic.server";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), history: vi.fn() }));
vi.mock("../lib/garden-rpc.server", () => ({ gardenRpc: mocks.rpc }));
vi.mock("@/lib/retention-report.functions", () => ({ retentionReportFn: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({ select: () => ({ gte: () => ({ in: mocks.history }) }) }),
  },
}));
const db = (allowed: boolean) =>
  ({ rpc: async () => ({ data: allowed, error: null }) }) as unknown as Db;
const d = "2026-03-11";
beforeEach(() => vi.resetAllMocks());

it("verifica o cargo antes de qualquer leitura do relatório", async () => {
  await expect(retentionReport(db(false), "visitor")).rejects.toThrow("administrativo");
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.history).not.toHaveBeenCalled();
});

it("pondera grupos de tamanhos diferentes e distingue zero de dia incompleto", async () => {
  const rows = [
    { d, players: 9, returning_players: 1, n: 1 },
    { d, players: 1, returning_players: 1, n: 1 },
    { d, players: 9, returning_players: 0, n: 7 },
    { d, players: 1, returning_players: 0, n: 7 },
  ];
  expect(sessionDays(rows.slice(0, 2))[0]?.d7_pct).toBeNull();
  mocks.rpc.mockRejectedValueOnce(new Error("unavailable", { cause: "PGRST202" }));
  mocks.history.mockResolvedValueOnce({ data: rows, error: null });
  const report = await retentionReport(db(true), "admin");
  expect(report.days).toEqual([
    { cohort: d, entries: 10, d1_pct: 20, d7_pct: 0, d3_pct: null, steps: null },
  ]);
  const html = renderToStaticMarkup(<RetentionResults report={report} />);
  expect(html).toContain("Primeira sessão registrada");
  expect(html).not.toContain("Dia 3");
  expect(html).toContain(">0%</dd>");
});

it("ignora dados pessoais e informa quando a medição do primeiro dia ainda não existia", async () => {
  mocks.rpc.mockResolvedValueOnce([
    {
      cohort: d,
      entries: 6,
      d1_pct: 50,
      d3_pct: 0,
      d7_pct: null,
      loaded: 0,
      battles: 0,
      planted: 0,
      first_wins: 2,
      stage_two: 0,
      typical_load_ms: null,
      player_name: "private",
    },
  ]);
  const report = await retentionReport(db(true), "admin");
  expect(JSON.stringify(report)).not.toContain("private");
  const html = renderToStaticMarkup(<RetentionResults report={report} />);
  expect(html).toContain("Sem sinais de interface");
  expect(html).toContain("Dia 3");
  expect(html).toContain(">—</dd>");
  expect(html).not.toContain("Carregaram o jogo");
});

it("exibe o funil de primeira sessão com a mediana de abertura", async () => {
  mocks.rpc.mockResolvedValueOnce([
    {
      cohort: d,
      entries: 10,
      d1_pct: 20,
      d3_pct: null,
      d7_pct: null,
      loaded: 9,
      battles: 7,
      planted: 5,
      first_wins: 3,
      stage_two: 2,
      typical_load_ms: 3200,
    },
  ]);
  const report = await retentionReport(db(true), "admin");
  const html = renderToStaticMarkup(<RetentionResults report={report} />);
  expect(html).toContain("3,2 s");
  expect(html).toContain("2 · 20%");
  expect(html.match(/<progress/g)).toHaveLength(5);
});

it("não mistura fontes quando a consulta principal falha por outro motivo", async () => {
  mocks.rpc.mockRejectedValueOnce(new Error("unavailable", { cause: "timeout" }));
  await expect(retentionReport(db(true), "admin")).rejects.toThrow();
  expect(mocks.history).not.toHaveBeenCalled();
});
