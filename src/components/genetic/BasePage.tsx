/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { locale } from "../../../.lovable/imports/mutant-garden/language";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { baseStats } from "../../../.lovable/imports/mutant-garden/base";
import { geneticStateQuery } from "@/lib/genetic-query";
import { upgradeBaseFn } from "@/lib/genetic.functions";
import { GeneticShell } from "./GeneticShell";

export function BasePage() {
  const { data: state } = useSuspenseQuery(geneticStateQuery());
  const queryClient = useQueryClient();
  const upgrade = useServerFn(upgradeBaseFn);
  const [message, setMessage] = useState("");
  const current = baseStats(state.profile.baseLevel);
  const next = baseStats(state.profile.baseLevel + 1);
  const cost = state.baseUpgrade;
  const canAfford =
    state.profile.biomoedas >= cost.biomoedas && state.profile.alphaCores >= cost.alphaCores;
  const mutation = useMutation({
    mutationFn: upgrade,
    onSuccess: () => {
      setMessage(
        `Base elevada ao nível ${next.level}. Os novos atributos já valem na próxima batalha.`,
      );
      queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
    },
  });
  const tier = Math.min(3, Math.floor((current.level - 1) / 2));
  const format = (n: number) => n.toLocaleString(locale());
  const stats = [
    ["VIDA MÁXIMA", current.maxHp, next.maxHp, " HP", "life"],
    [
      "RESISTÊNCIA ESTRUTURAL",
      Math.round(current.resistance * 100),
      Math.round(next.resistance * 100),
      "%",
      "guard",
    ],
    ["DEFESA AUTOMÁTICA", current.defense, next.defense, "", "strike"],
  ] as const;
  return (
    <GeneticShell state={state} active="Base">
      <div className="citadel">
        <div className="citadelView">
          <div
            className="citadelArt"
            key={current.level}
            style={{ backgroundPosition: (tier % 2) * 100 + "% " + (tier > 1 ? 100 : 0) + "%" }}
          />
          <h1>Base — Nv. {current.level}</h1>
        </div>
        <section className="citadelStats">
          <h2>Fortaleça sua base</h2>
          {stats.map(([title, a, b, unit, art]) => (
            <div key={art} className="growthLine">
              <i className={art} />
              <div>
                <small>{title}</small>
                <strong>
                  {format(a)}
                  {unit} <span>→</span>{" "}
                  <b>
                    {format(b)}
                    {unit}
                  </b>
                </strong>
              </div>
              {b > a && (
                <em>
                  +{format(b - a)}
                  {unit}
                </em>
              )}
            </div>
          ))}
          <p>Contra-ataque automático de espinhos a cada 2,4 segundos.</p>
          <details>
            <summary>RESISTÊNCIA ESTRUTURAL</summary>
            <p>
              A resistência reduz todo dano recebido pela casa e é limitada a 45%. A defesa atinge o
              inimigo mais resistente que estiver atacando a base.
            </p>
          </details>
        </section>
        <section className="citadelBuy">
          {current.level === next.level ? (
            <b>Base — Nv. {current.level}</b>
          ) : (
            <>
              <div>
                <small>MELHORIA PARA O NÍVEL {next.level}</small>
                <div className="price">
                  {(
                    [
                      [state.profile.biomoedas, cost.biomoedas, "Biomoedas"],
                      [state.profile.alphaCores, cost.alphaCores, "Núcleos Alfa"],
                    ] as const
                  ).map(([balance, amount, label]) => (
                    <span key={label}>
                      <i className={label === "Biomoedas" ? "coins" : "core"} />
                      <b className={balance < amount ? "short" : ""}>{format(+balance)}</b> /{" "}
                      {format(+amount)} <span>{label}</span>
                    </span>
                  ))}
                </div>
              </div>
              <button
                disabled={!canAfford || mutation.isPending}
                onClick={() => {
                  setMessage("");
                  mutation.mutate({ data: undefined });
                }}
              >
                {mutation.isPending ? "Reforçando…" : "Melhorar base"}
              </button>
              {!canAfford && (
                <p>
                  Derrote chefes e resgate o <Link to="/cultivo">Cultivo Automático</Link> para
                  reunir os recursos.
                </p>
              )}
            </>
          )}
          {message && <p role="status">{message}</p>}
          {mutation.error && <p role="alert">{mutation.error.message}</p>}
        </section>
      </div>
    </GeneticShell>
  );
}
