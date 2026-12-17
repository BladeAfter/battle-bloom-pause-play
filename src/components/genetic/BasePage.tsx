/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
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
  const canAfford = state.profile.biomoedas >= cost.biomoedas && state.profile.alphaCores >= cost.alphaCores;
  const mutation = useMutation({
    mutationFn: upgrade,
    onSuccess: () => {
      setMessage(`Base elevada ao nível ${next.level}. Os novos atributos já valem na próxima batalha.`);
      queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
    },
  });
  return (
    <GeneticShell state={state} active="Base">
      <section className="section-heading"><small>ENGENHARIA DO JARDIM</small><h1>Fortaleça sua base</h1><p>Reforce a casa que protege sua última colheita. Cada nível altera seus atributos reais e adiciona novos detalhes à construção.</p></section>
      <div className="base-upgrade-layout">
        <section className={`base-blueprint tier-${Math.min(4, Math.floor((current.level - 1) / 2))}`}>
          <div className="base-house-preview" aria-label={`Casa nível ${current.level}`}><i className="roof"/><i className="window one"/><i className="window two"/><i className="door"/><i className="defense-vine"/></div>
          <div><small>ESTRUTURA ATUAL</small><h2>Base — Nv. {current.level}</h2><p>Contra-ataque automático de espinhos a cada 2,4 segundos.</p></div>
        </section>
        <section className="base-upgrade-stats">
          <div><small>VIDA MÁXIMA</small><span>{current.maxHp.toLocaleString("pt-BR")} HP</span><b>→ {next.maxHp.toLocaleString("pt-BR")} HP <em>+{cost.hpPerLevel}</em></b></div>
          <div><small>RESISTÊNCIA ESTRUTURAL</small><span>{Math.round(current.resistance * 100)}%</span><b>→ {Math.round(next.resistance * 100)}% <em>+{Math.round(cost.resistancePerLevel * 100)}%</em></b></div>
          <div><small>DEFESA AUTOMÁTICA</small><span>{current.defense} de dano</span><b>→ {next.defense} de dano <em>+{cost.defensePerLevel}</em></b></div>
          <p>A resistência reduz todo dano recebido pela casa e é limitada a 45%. A defesa atinge o inimigo mais resistente que estiver atacando a base.</p>
        </section>
      </div>
      <section className="base-upgrade-action"><div><small>MELHORIA PARA O NÍVEL {next.level}</small><h2>{cost.biomoedas} Biomoedas + {cost.alphaCores} Núcleo Alfa</h2><p>Saldo: {state.profile.biomoedas.toLocaleString("pt-BR")} Biomoedas · {state.profile.alphaCores} Núcleos Alfa</p></div><button className="primary-action" disabled={!canAfford || mutation.isPending} onClick={() => { setMessage(""); mutation.mutate({ data: undefined }); }}>{mutation.isPending ? "Reforçando…" : "Melhorar base"}</button>{!canAfford && <p>Derrote chefes e resgate o <Link to="/cultivo">Cultivo Automático</Link> para reunir os recursos.</p>}{message && <p className="success-message" role="status">{message}</p>}{mutation.error && <p role="alert" className="form-error">{mutation.error.message}</p>}</section>
    </GeneticShell>
  );
}
