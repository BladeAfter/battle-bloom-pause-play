import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { seeds } from "../../../.lovable/imports/mutant-garden/game.ts";
import { geneticStateQuery } from "@/lib/genetic-query";
import { rarityNames, stageNames, type IncubationResult } from "@/lib/genetic";
import { claimCultivationFn, equipBioimplantFn, incubateGeneticFn, metamorphoseGeneticFn, updateDeckFn, updateIdentityFn } from "@/lib/genetic.functions";
import { GeneticShell } from "./GeneticShell";
import { PlantPortrait } from "./PlantPortrait";
import { SpeciesInspector } from "./SpeciesInspector";

function useGeneticPage() {
  const query = useSuspenseQuery(geneticStateQuery());
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
  return { state: query.data, refresh };
}

function MutationMessage({ error }: { error: Error | null }) {
  return error ? <p role="alert" className="form-error">{error.message}</p> : null;
}

export function IncubationPage() {
  const { state, refresh } = useGeneticPage();
  const incubate = useServerFn(incubateGeneticFn);
  const [result, setResult] = useState<IncubationResult>();
  const [revealed, setRevealed] = useState(false);
  const [inspected, setInspected] = useState<number | null>(null);
  const mutation = useMutation({
    mutationFn: incubate,
    onSuccess: (data) => {
      setResult(data);
      setRevealed(false);
      refresh();
    },
  });
  const freeUsed = state.profile.lastFreeIncubation === state.serverTime.slice(0, 10);
  function run(amount: 1 | 10, free: boolean) {
    setResult(undefined);
    setRevealed(false);
    mutation.mutate({ data: { amount, free } });
  }
  return (
    <GeneticShell state={state} active="Incubação">
      <section className="incubation-layout">
        <div className="incubator-column">
          <div className="section-heading"><small>BIOSSÍNTESE CONTROLADA</small><h1>Incubação Genética</h1><p>Uma semente. Sete possibilidades. Cada descoberta cria uma nova história no seu jardim.</p></div>
          <div className={`bio-capsule ${mutation.isPending ? "charging" : ""} ${result ? "charged" : ""} ${revealed ? "revealed" : ""}`}>
            <div className="capsule-glass"><div className="capsule-energy" /><div className="seed-body"><i /><i /><i /></div><div className="capsule-roots"><i /><i /><i /></div></div>
            <div className="capsule-base"><span>{mutation.isPending ? "SINTETIZANDO DNA" : result ? "CICLO COMPLETO" : "CÁPSULA PRONTA"}</span></div>
          </div>
          {result && !revealed && <button className="primary-action reveal-button" onClick={() => setRevealed(true)}>Revelar {result.results.length === 1 ? "espécie" : "descobertas"}</button>}
          {result && revealed && <div className="discovery-results">{result.results.map((drop, index) => <article key={`${result.reference}-${index}`} className={`discovery-drop rarity-${drop.rarity}`} style={{ animationDelay: `${index * 70}ms` }}><PlantPortrait species={drop.species} rarity={drop.rarity} large /><small>{rarityNames[drop.rarity]}</small><h3>{seeds[drop.species]![1]}</h3><p>{drop.duplicate ? `Duplicada convertida em +${drop.dnaGain} DNA` : "Nova espécie na coleção"}</p><button className="discovery-model-button" onClick={() => setInspected(drop.species)}>Ver {seeds[drop.species]![1]} em 3D</button></article>)}</div>}
          {inspected !== null && <SpeciesInspector species={inspected} rarity={result?.results.find((drop) => drop.species === inspected)?.rarity ?? 0} stage={0} onClose={() => setInspected(null)} />}
          <MutationMessage error={mutation.error} />
          <div className="incubation-actions">
            <button onClick={() => run(1, true)} disabled={freeUsed || mutation.isPending}><small>INCUBAÇÃO DIÁRIA</small><b>{freeUsed ? "Volte amanhã" : "Gratuita hoje"}</b></button>
            <button onClick={() => run(1, false)} disabled={state.profile.geneticSeeds < 1 || mutation.isPending}><small>INCUBAR 1</small><b>1 Semente Genética</b></button>
            <button className="primary-action" onClick={() => run(10, false)} disabled={state.profile.geneticSeeds < 10 || mutation.isPending}><small>INCUBAR 10</small><b>10 Sementes Genéticas</b></button>
          </div>
          <p className="pity-note">Proteção genética: após 9 resultados abaixo de Mutante, a próxima incubação garante Mutante ou superior. Duplicadas viram Amostras de DNA.</p>
        </div>
        <aside className="probability-panel"><small>PROBABILIDADES ATIVAS</small><h2>Espectro genético</h2>{state.probabilities.map((probability, rarity) => <div className={`probability-row rarity-${rarity}`} key={rarityNames[rarity]}><i /><span>{rarityNames[rarity]}</span><b>{probability.toLocaleString("pt-BR")}%</b></div>)}<hr /><small>HISTÓRICO RECENTE</small>{state.discoveries.length ? state.discoveries.slice(0, 8).map((drop) => <div className="history-row" key={drop.id}><span>{seeds[drop.species]![1]}<small>{rarityNames[drop.rarity]} · {drop.duplicate ? `+${drop.dnaGain} DNA` : "nova"}</small></span><time>{new Date(drop.createdAt).toLocaleDateString("pt-BR")}</time></div>) : <p>Sua primeira descoberta aparecerá aqui.</p>}</aside>
      </section>
    </GeneticShell>
  );
}

export function CollectionPage() {
  const { state, refresh } = useGeneticPage();
  const [deck, setDeck] = useState(state.profile.selectedDeck);
  const [inspected, setInspected] = useState<number | null>(null);
  const updateDeck = useServerFn(updateDeckFn);
  const equip = useServerFn(equipBioimplantFn);
  const mutation = useMutation({ mutationFn: updateDeck, onSuccess: refresh });
  const implantMutation = useMutation({ mutationFn: equip, onSuccess: refresh });
  const inspectedPlant = state.plants.find((plant) => plant.species === inspected);
  function toggle(species: number) {
    setDeck((current) => current.includes(species) ? current.filter((id) => id !== species) : current.length < 6 ? [...current, species] : current);
  }
  return (
    <GeneticShell state={state} active="Coleção">
      <section className="section-heading"><small>HERBÁRIO VIVO</small><h1>Coleção de plantas</h1><p>{state.plants.length}/22 espécies descobertas. Abra a anatomia em 3D ou selecione seis para formar sua equipe.</p></section>
      <div className="collection-toolbar"><span>Equipe: <b>{deck.length}/6</b></span><button className="primary-action" disabled={deck.length !== 6 || mutation.isPending} onClick={() => mutation.mutate({ data: { deck } })}>Salvar equipe</button></div>
      <MutationMessage error={mutation.error ?? implantMutation.error} />
      {inspectedPlant && <SpeciesInspector species={inspectedPlant.species} rarity={inspectedPlant.rarity} stage={inspectedPlant.geneticStage} onClose={() => setInspected(null)} />}
      <div className="plant-collection-grid">{state.plants.map((plant) => {
        const seed = seeds[plant.species]!;
        const selected = deck.includes(plant.species);
        return <article className={`collection-plant rarity-${plant.rarity} ${selected ? "selected" : ""}`} key={plant.id}>
          <button className="plant-select" onClick={() => toggle(plant.species)} aria-pressed={selected} aria-label={`${selected ? "Remover" : "Adicionar"} ${seed[1]} ${selected ? "da" : "à"} equipe`}><PlantPortrait species={plant.species} rarity={plant.rarity} stage={plant.geneticStage} /><small>{rarityNames[plant.rarity]}</small><h2>{seed[1]}</h2><p>{seed[0]}</p><span>{stageNames[plant.geneticStage]}</span></button>
          <button className="model-open" onClick={() => setInspected(plant.species)}>Ver {seed[1]} em 3D</button>
          <div className="plant-stats"><span>ATAQUE <b>{Math.round(seed[7] * (1 + plant.geneticStage * .14 + plant.rarity * .03))}</b></span><span>VIDA <b>{Math.round(seed[4] * (1 + plant.geneticStage * .18 + plant.rarity * .025))}</b></span><span>ALCANCE <b>{seed[5]}</b></span></div>
          <p className="plant-ability">{seed[8]}</p>
          <button className="implant-button" disabled={plant.bioimplant >= 3 || state.profile.bioimplants < 1 || implantMutation.isPending} onClick={() => implantMutation.mutate({ data: { collectionId: plant.id } })}>Bioimplantes {plant.bioimplant}/3 · instalar</button>
          <Link to="/metamorfose">Fortalecer espécie</Link>
        </article>;
      })}</div>
    </GeneticShell>
  );
}

export function MetamorphosisPage() {
  const { state, refresh } = useGeneticPage();
  const metamorphose = useServerFn(metamorphoseGeneticFn);
  const mutation = useMutation({ mutationFn: metamorphose, onSuccess: refresh });
  return (
    <GeneticShell state={state} active="Metamorfose">
      <section className="section-heading"><small>CINCO ESTÁGIOS DE VIDA</small><h1>Metamorfose</h1><p>Novas raízes, folhas, espinhos e uma coroa genética. Cada estágio melhora vida, ataque, velocidade e a habilidade da espécie.</p></section>
      <MutationMessage error={mutation.error} />
      <div className="metamorphosis-list">{state.plants.map((plant) => { const stage = plant.geneticStage; const next = stage + 1; const dna = state.evolutionCosts.dna[stage] ?? 0; const energy = state.evolutionCosts.bioenergy[stage] ?? 0; const cores = state.evolutionCosts.cores[stage] ?? 0; return <article className={`metamorphosis-plant rarity-${plant.rarity}`} key={plant.id}><PlantPortrait species={plant.species} rarity={plant.rarity} stage={stage} large /><div className="metamorphosis-info"><small>{rarityNames[plant.rarity]} · {seeds[plant.species]![0]}</small><h2>{seeds[plant.species]![1]}</h2><div className="genetic-stages">{stageNames.map((name, index) => <span className={index <= stage ? "complete" : ""} key={name}><i>{index + 1}</i>{name}</span>)}</div><p>{seeds[plant.species]![8]}</p></div><div className="evolution-cost">{stage >= 4 ? <><b>Ascensão completa</b><span>A espécie alcançou sua forma máxima.</span></> : <><small>PRÓXIMA FORMA: {stageNames[next]}</small><b>{dna} DNA + {energy} Bioenergia{cores ? ` + ${cores} Núcleos Alfa` : ""}</b><button className="primary-action" disabled={mutation.isPending || state.profile.dnaSamples < dna || state.profile.bioenergia < energy || state.profile.alphaCores < cores} onClick={() => mutation.mutate({ data: { collectionId: plant.id } })}>Realizar metamorfose</button></>}</div></article>})}</div>
    </GeneticShell>
  );
}

export function CultivationPage() {
  const { state, refresh } = useGeneticPage();
  const claim = useServerFn(claimCultivationFn);
  const mutation = useMutation({ mutationFn: claim, onSuccess: refresh });
  const cultivation = state.cultivation;
  return (
    <GeneticShell state={state} active="Cultivo">
      <section className="cultivation-hero"><div className="section-heading"><small>PRODUÇÃO AUTÔNOMA</small><h1>Cultivo Automático</h1><p>Suas raízes continuam trabalhando enquanto você está fora. O ritmo só aumenta quando uma nova Aberração Alfa é derrotada.</p></div><div className="cultivation-vat" aria-hidden="true"><i /><i /><i /><span>MG</span></div></section>
      <section className="cultivation-meter"><div><small>ÚLTIMO CHEFE DERROTADO</small><h2>{state.profile.lastBoss ? `Fase ${state.profile.lastBoss}` : "Nenhum Alfa derrotado"}</h2><p>{cultivation.rate ? `${cultivation.rate.toLocaleString("pt-BR")} Biomoedas por hora` : "Derrote o Alfa da fase 10 para iniciar a produção."}</p></div><div className="cultivation-total"><small>PRONTO PARA RESGATE</small><b>{cultivation.pending.toLocaleString("pt-BR")}</b><span>Biomoedas · {cultivation.hours.toFixed(2)}h de 8h</span></div><progress max={8} value={cultivation.hours} /><p>{cultivation.remainingHours > 0 ? `${cultivation.remainingHours.toFixed(2)}h até a capacidade máxima` : "Capacidade máxima atingida"}</p><button className="primary-action" disabled={!cultivation.pending || mutation.isPending} onClick={() => mutation.mutate({ data: undefined })}>Resgatar cultivo</button><MutationMessage error={mutation.error} /></section>
      <section className="cultivation-history"><h2>Histórico de recompensas</h2>{state.claims.length ? state.claims.map((claim) => <div key={claim.id}><span>+{claim.amount.toLocaleString("pt-BR")} Biomoedas<small>Alfa da fase {claim.bossStage} · {claim.hours.toFixed(2)}h</small></span><time>{new Date(claim.claimedAt).toLocaleString("pt-BR")}</time></div>) : <p>Nenhum resgate realizado ainda.</p>}</section>
    </GeneticShell>
  );
}

export function ProfilePage() {
  const { state, refresh } = useGeneticPage();
  const [nickname, setNickname] = useState(state.profile.nickname);
  const [avatar, setAvatar] = useState(state.profile.avatar);
  const update = useServerFn(updateIdentityFn);
  const mutation = useMutation({ mutationFn: update, onSuccess: refresh });
  const avatars = [{ id: "brasa", species: 0 }, { id: "geada", species: 1 }, { id: "raio", species: 2 }, { id: "nova", species: 7 }] as const;
  return (
    <GeneticShell state={state} active="Perfil"><section className="profile-editor"><div className="section-heading"><small>IDENTIDADE DO GUARDIÃO</small><h1>Meu perfil</h1><p>Personalize como você aparece no laboratório e no ranking.</p></div><label>Apelido<input value={nickname} maxLength={24} minLength={2} onChange={(event) => setNickname(event.target.value)} /></label><fieldset><legend>Avatar</legend><div className="avatar-options">{avatars.map((item) => <button key={item.id} className={avatar === item.id ? "selected" : ""} onClick={() => setAvatar(item.id)} aria-label={`Avatar ${item.id}`} aria-pressed={avatar === item.id}><PlantPortrait species={item.species} large /></button>)}</div></fieldset><button className="primary-action" disabled={nickname.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate({ data: { nickname, avatar: avatar as "brasa" | "geada" | "raio" | "nova" } })}>Salvar perfil</button>{mutation.isSuccess && <p className="success-message">Perfil atualizado.</p>}<MutationMessage error={mutation.error} /></section></GeneticShell>
  );
}
