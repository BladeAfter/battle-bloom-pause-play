import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { retentionReportFn } from "@/lib/retention-report.functions";
import type { RetentionReport } from "@/lib/retention-report.server";
import "./retention.css";

const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const percent = (n: number | null) => (n == null ? "—" : number.format(n) + "%");
const date = (iso: string) => iso.split("-").reverse().join("/");

export function RetentionResults({ report }: { report: RetentionReport }) {
  const [selected, select] = useState("");
  const day = report.days.find((d) => d.cohort === selected) ?? report.days[0];
  const profiles = report.source === "profiles";
  const steps = day?.steps;
  if (!day) return <p>Ainda não há dados para os últimos 30 dias.</p>;
  const visible = steps && (steps.loaded || steps.planted || steps.battles || steps.stage_two);
  const counts = steps
    ? ([
        ["Carregaram o jogo", steps.loaded],
        ["Iniciaram a defesa", steps.battles],
        ["Plantaram", steps.planted],
        ["Venceram a fase 1", steps.first_wins],
        ["Entraram na fase 2", steps.stage_two],
      ] as const)
    : [];
  return (
    <>
      <label>
        {profiles ? "Cadastro pelo Telegram" : "Primeira sessão registrada"} · UTC
        <select value={day.cohort} onChange={(e) => select(e.currentTarget.value)}>
          {report.days.map((d) => (
            <option key={d.cohort} value={d.cohort}>
              {date(d.cohort)} · {d.entries} {d.entries === 1 ? "jogador" : "jogadores"}
            </option>
          ))}
        </select>
      </label>
      <dl>
        <div>
          <dt>Dia 1</dt>
          <dd>{percent(day.d1_pct)}</dd>
        </div>
        {profiles && (
          <div>
            <dt>Dia 3</dt>
            <dd>{percent(day.d3_pct)}</dd>
          </div>
        )}
        <div>
          <dt>Dia 7</dt>
          <dd>{percent(day.d7_pct)}</dd>
        </div>
      </dl>
      <p>Percentual do grupo que voltou em cada dia. O traço indica um dia ainda incompleto.</p>
      {steps ? (
        <div>
          <h3>Primeiras 24 horas</h3>
          {visible ? (
            <>
              {counts.map(([label, count]) => (
                <div className="retention-step" key={label}>
                  <span>{label}</span>
                  <strong>
                    {count} · {percent((100 * count) / day.entries)}
                  </strong>
                  <progress value={count} max={day.entries} aria-label={label} />
                </div>
              ))}
              {steps.typical_load_ms != null && (
                <p>
                  Tempo mediano até a abertura · {number.format(steps.typical_load_ms / 1000)} s
                </p>
              )}
              <p>
                Vitórias confirmadas pelo servidor. Os demais sinais podem faltar por perda de
                conexão.
              </p>
            </>
          ) : (
            <p>
              Vitórias confirmadas na fase 1 · {steps.first_wins}. Sem sinais de interface
              disponíveis para este grupo.
            </p>
          )}
        </div>
      ) : (
        <p>
          Histórico por primeira sessão. As etapas da campanha e o dia 3 dependem da ativação das
          novas métricas no Lovable.
        </p>
      )}
    </>
  );
}
export function RetentionAdmin() {
  const getReport = useServerFn(retentionReportFn);
  const [data, show] = useState<RetentionReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState(false);
  async function refresh() {
    setBusy(true);
    fail(false);
    try {
      show(await getReport());
    } catch {
      fail(true);
      show(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="retention-report" aria-busy={busy}>
      <small>ÚLTIMOS 30 DIAS</small>
      <h2>Retorno dos jogadores</h2>
      <button type="button" disabled={busy} onClick={() => void refresh()}>
        {busy ? "Consultando…" : data ? "Atualizar" : "Consultar retenção"}
      </button>
      {error && <p role="alert">Não foi possível consultar a retenção. Tente novamente.</p>}
      {data && <RetentionResults report={data} />}
    </section>
  );
}
