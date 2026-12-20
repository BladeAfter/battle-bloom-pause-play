/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { useState } from "react";
import { readLanguage, translate } from "@/lib/mutabloom-language";
import { useServerFn } from "@tanstack/react-start";
import { booksFn, type Books, type AdminChange } from "@/lib/economy.functions";
import { missionAdminFn, type MissionAdmin } from "@/lib/ambassador.functions";

type Tab = "alliance" | "economy";
const fields = {
  alliance: {
    maximum: "Teto total em nanoGRAM",
    daily_limit: "EP por beneficiário por dia",
    minimum_wins: "Vitórias exigidas",
    delay_hours: "Carência em horas",
    rates: "Níveis 1 / 2 / 3 em pontos-base",
  },
  economy: {
    days: "Horizonte interno em dias",
    rate: "AV por GRAM",
    unit: "nanoGRAM por EP",
    minimum: "Reserva mínima em nanoGRAM",
    daily: "Orçamento diário EP",
    runs: "Partidas elegíveis",
    cap: "EP por jogador por dia",
    hp: "Vida do chefe mundial",
    world: "Parcela mundial dos chefões (%)",
    pools: "Batalhas / chefões / eventos (%)",
    shares: "Fundo / reserva / manutenção / marketing (%)",
    weights: "Poder / raridade / nível / mutação / desempenho (%)",
  },
};
export function EconomyAdmin() {
  const read = useServerFn(booksFn),
    mission = useServerFn(missionAdminFn);
  const [data, set] = useState<Books>(),
    [dna, display] = useState<MissionAdmin>(),
    [busy, wait] = useState(false),
    [error, note] = useState(""),
    [code, edit] = useState(""),
    [offset, page] = useState(0);
  async function run(change: AdminChange) {
    if (busy) return;
    wait(true);
    note("");
    try {
      set(await read({ data: change }));
      page(change.op === "admin" ? change.offset : 0);
    } catch {
      note("Operação indisponível. Confira os limites, as permissões e o ambiente de testes.");
    } finally {
      wait(false);
    }
  }
  async function loadMission(price: number | null) {
    wait(true);
    note("");
    try {
      display(await mission({ data: { price } }));
    } catch {
      note("Missão indisponível.");
    } finally {
      wait(false);
    }
  }
  function panel(tab: Tab) {
    if (!data) return null;
    const cfg = data[tab],
      isAlliance = tab === "alliance";
    const flag = isAlliance ? "enabled" : "paused";
    return (
      <form
        key={JSON.stringify(cfg)}
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const values: Record<string, number | number[]> = {};
          for (const key of Object.keys(fields[tab])) {
            const numbers = form.getAll(key).map(Number);
            values[key] = numbers.length === 1 ? numbers[0]! : numbers;
          }
          void run({
            op: isAlliance ? "configure" : "policy",
            [flag]: form.has(flag),
            ...values,
          } as AdminChange);
        }}
      >
        <fieldset disabled={busy}>
          <legend>{isAlliance ? "Bloom Alliance" : "Reward Treasury"}</legend>
          <label>
            <input
              name={flag}
              type="checkbox"
              defaultChecked={isAlliance ? data.alliance.enabled : data.economy.paused}
              disabled={isAlliance && !data.approved}
            />
            {isAlliance ? "Ativar comissões de teste" : "Suspender novas emissões"}
          </label>
          {Object.entries(fields[tab]).map(([key, label]) => {
            const value = cfg[key as keyof typeof cfg] as unknown as number | number[];
            return (
              <label key={key} style={{ display: "block" }}>
                {label}
                <div style={{ display: "flex", gap: 4 }}>
                  {[value].flat().map((n, i) => (
                    <input
                      style={{ width: "100%", minWidth: 0 }}
                      key={i}
                      type="number"
                      required
                      min="0"
                      name={key}
                      defaultValue={n}
                    />
                  ))}
                </div>
              </label>
            );
          })}
          <button>Salvar</button>
        </fieldset>
      </form>
    );
  }
  const a = data?.alliance,
    r = data?.economy;
  return (
    <section>
      <h2>Bloom Alliance · TESTNET</h2>
      <button disabled={busy} onClick={() => void run({ op: "admin", offset: 0 })}>
        Consultar economia
      </button>
      <button disabled={busy} onClick={() => void loadMission(null)}>
        Bloom Ambassador
      </button>
      {error && <p role="alert">{error}</p>}
      {dna && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadMission(Number(new FormData(e.currentTarget).get("price")));
          }}
        >
          <p>
            {dna.players} perfis verificados hoje · DNA resgatado hoje {dna.today} · Total{" "}
            {dna.total} · DNA utilizado hoje {dna.used}
          </p>
          <label>
            DNA diário
            <input name="price" type="number" min="1" required max="20" defaultValue={dna.dna} />
          </label>
          <button disabled={busy}>Salvar</button>
        </form>
      )}
      {r && a && (
        <>
          <p>
            nanoGRAM · Receita {r.revenue} · Fundo {r.fund} · Reserva de segurança {r.safety} ·
            Manutenção {r.development} · Cobertura {r.reserve} · Obrigações {r.owed}
          </p>
          <p>
            Ativos {r.active} · EP distribuída {r.paid} · Referência bruta diária {r.target} EP
          </p>
          <p>
            Marketing em nanoGRAM · Livre {a.available} · Reservado {a.reserved} · Distribuído{" "}
            {a.distributed}
          </p>
          <div className="admin-grid">
            {panel("economy")}
            {panel("alliance")}
          </div>
          <label>
            Código de indicação
            <input
              maxLength={8}
              value={code}
              onChange={(e) => edit(e.target.value.toUpperCase())}
            />
          </label>
          <button disabled={busy} onClick={() => void run({ op: "block", code })}>
            Bloquear
          </button>
          <button disabled={busy} onClick={() => void run({ op: "unblock", code })}>
            Desbloquear
          </button>
          {a.queue.map((c) => (
            <div key={c.id}>
              <p>
                {c.from} → {c.code} · Nível {c.level} · {c.amount} EP · {c.status} ·{" "}
                {new Date(c.after).toLocaleString()}
              </p>
              <button
                disabled={busy || !data?.approved || !a.enabled}
                onClick={() => {
                  const op =
                    c.status === "pending"
                      ? "review"
                      : c.status === "review"
                        ? "approve"
                        : "credit";
                  if (
                    op === "approve" &&
                    !window.confirm(translate("Conciliação e análise antifraude concluídas? A aprovação credita EP imediatamente no saldo sacável de teste.", readLanguage()))
                  )
                    return;
                  void run({ op, id: c.id, cleared: op === "approve" });
                }}
              >
                {c.status === "pending"
                  ? "Iniciar análise"
                  : c.status === "review"
                    ? "Aprovar e creditar EP"
                    : "Creditar EP"}
              </button>
              <button
                disabled={busy}
                onClick={() => void run({ op: "reject", id: c.id, cleared: false })}
              >
                Rejeitar
              </button>
            </div>
          ))}
          {offset > 0 && (
            <button onClick={() => void run({ op: "admin", offset: offset - 50 })}>Anterior</button>
          )}
          {a.queue.length === 50 && (
            <button onClick={() => void run({ op: "admin", offset: offset + 50 })}>Próxima</button>
          )}
        </>
      )}
    </section>
  );
}
