import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { geneticStateQuery, leaderboardQuery } from "@/lib/genetic-query";
import { rarityNames } from "@/lib/genetic";
import { purchaseResourceFn, updateGameConfigFn } from "@/lib/genetic.functions";
import { GeneticShell } from "./GeneticShell";
import { PlantPortrait } from "./PlantPortrait";

export function ShopPage() {
  const { data: state } = useSuspenseQuery(geneticStateQuery());
  const purchase = useServerFn(purchaseResourceFn);
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const mutation = useMutation({ mutationFn: purchase, onSuccess: () => { setMessage("Item adicionado ao seu inventário."); queryClient.invalidateQueries({ queryKey: ["genetic-state"] }); } });
  const items = [
    { id: "genetic_seed", name: "Semente Genética", description: "Uma incubação individual.", cost: `${state.storePrices.genetic_seed} Biomoedas`, balance: state.profile.biomoedas, price: state.storePrices.genetic_seed, species: 5 },
    { id: "bioenergy_100", name: "100 Bioenergia", description: "Fortaleça estágios genéticos.", cost: `${state.storePrices.bioenergy_100} Biomoedas`, balance: state.profile.biomoedas, price: state.storePrices.bioenergy_100, species: 17 },
    { id: "seed_pack_crystal", name: "Pacote com 5 sementes", description: "Troca de Cristal de Mutação.", cost: `${state.storePrices.seed_pack_crystal} Cristal`, balance: state.profile.mutationCrystals, price: state.storePrices.seed_pack_crystal, species: 7 },
    { id: "bioimplant", name: "Bioimplante", description: "Até três por espécie; cada um melhora ataque e vida.", cost: `${state.storePrices.bioimplant} Núcleos Alfa`, balance: state.profile.alphaCores, price: state.storePrices.bioimplant, species: 16 },
  ] as const;
  return <GeneticShell state={state} active="Loja"><section className="section-heading"><small>TROCA DE RECURSOS</small><h1>Loja do laboratório</h1><p>Sem dinheiro real. Use apenas os recursos conquistados no jardim.</p></section><div className="shop-grid">{items.map((item) => <article key={item.id}><PlantPortrait species={item.species} large /><h2>{item.name}</h2><p>{item.description}</p><b>{item.cost}</b><button className="primary-action" disabled={mutation.isPending || item.balance < item.price} onClick={() => { setMessage(""); mutation.mutate({ data: { item: item.id } }); }}>Trocar recurso</button></article>)}</div>{message && <p className="success-message">{message}</p>}{mutation.error && <p role="alert" className="form-error">{mutation.error.message}</p>}</GeneticShell>;
}

export function MissionsPage() {
  const { data: state } = useSuspenseQuery(geneticStateQuery());
  const missions = [
    { title: "Primeiras raízes", description: "Alcance a fase 2 da campanha.", progress: Math.min(1, state.profile.highestStage), target: 1, to: "/" },
    { title: "Caçador de Alfa", description: "Derrote a Aberração da fase 10.", progress: Math.min(10, state.profile.lastBoss), target: 10, to: "/" },
    { title: "Herbário diversificado", description: "Descubra 10 espécies diferentes.", progress: Math.min(10, state.plants.length), target: 10, to: "/incubacao" },
    { title: "Forma ascendente", description: "Leve uma espécie à Ascensão Genética.", progress: state.plants.filter((plant) => plant.geneticStage === 4).length, target: 1, to: "/metamorfose" },
  ] as const;
  return <GeneticShell state={state} active="Missões"><section className="section-heading"><small>DIÁRIO DO GUARDIÃO</small><h1>Missões genéticas</h1><p>Objetivos derivados do seu progresso real, sem recompensas fictícias.</p></section><div className="mission-list">{missions.map((mission) => <article key={mission.title}><div><small>{mission.progress}/{mission.target}</small><h2>{mission.title}</h2><p>{mission.description}</p><progress max={mission.target} value={mission.progress} /></div><Link to={mission.to}>{mission.progress >= mission.target ? "Concluída" : "Continuar"}</Link></article>)}</div></GeneticShell>;
}

export function RankingPage() {
  const { data: state } = useSuspenseQuery(geneticStateQuery());
  const { data: ranking } = useSuspenseQuery(leaderboardQuery());
  const avatars = { brasa: 0, geada: 1, raio: 2, nova: 7 };
  return <GeneticShell state={state} active="Ranking"><section className="section-heading"><small>GUARDIÕES DA ÚLTIMA COLHEITA</small><h1>Ranking de campanha</h1><p>Classificação pelo Alfa mais avançado e depois pela fase desbloqueada.</p></section><div className="ranking-list">{ranking.map((entry, index) => <article key={`${entry.nickname}-${index}`}><b className="ranking-position">{index + 1}</b><PlantPortrait species={avatars[entry.avatar as keyof typeof avatars] ?? 0} /><div><h2>{entry.nickname}</h2><p>Fase {entry.highestStage + 1}</p></div><span>{entry.lastBoss ? `Alfa ${entry.lastBoss}` : "Sem Alfa"}</span></article>)}</div></GeneticShell>;
}

export function AdminPage() {
  const { data: state } = useSuspenseQuery(geneticStateQuery());
  const [probabilities, setProbabilities] = useState(state.probabilities);
  const [rates, setRates] = useState(state.cultivationRates.slice(0, 10));
  const [health, setHealth] = useState(state.difficulty.healthPerStage);
  const [baseEnemies, setBaseEnemies] = useState(state.difficulty.baseEnemies);
  const update = useServerFn(updateGameConfigFn);
  const [message, setMessage] = useState("");
  const mutation = useMutation({ mutationFn: update, onSuccess: () => setMessage("Configuração publicada e registrada.") });
  if (!state.isAdmin) return <GeneticShell state={state} active="Admin"><section className="genetic-error"><h1>Acesso administrativo necessário</h1></section></GeneticShell>;
  const total = probabilities.reduce((sum, value) => sum + value, 0);
  function save(key: "rarity_probabilities" | "cultivation_rates" | "difficulty", value: unknown) {
    setMessage("");
    mutation.mutate({ data: { key, value } });
  }
  return <GeneticShell state={state} active="Admin"><section className="section-heading"><small>CONTROLE DE BALANCEAMENTO</small><h1>Administração genética</h1><p>Alterações validadas no servidor e registradas no histórico econômico.</p></section><div className="admin-grid"><section><h2>Probabilidades</h2>{probabilities.map((value, index) => <label key={rarityNames[index]}>{rarityNames[index]}<input type="number" step="0.01" min="0" max="100" value={value} onChange={(event) => setProbabilities((current) => current.map((item, i) => i === index ? Number(event.target.value) : item))} /></label>)}<p>Total: <b>{total.toFixed(2)}%</b></p><button disabled={Math.abs(total - 100) > .0001 || mutation.isPending} onClick={() => save("rarity_probabilities", probabilities)}>Salvar probabilidades</button></section><section><h2>Cultivo por hora</h2>{rates.map((value, index) => <label key={index}>Fase {(index + 1) * 10}<input type="number" min="0" value={value} onChange={(event) => setRates((current) => current.map((item, i) => i === index ? Number(event.target.value) : item))} /></label>)}<button disabled={mutation.isPending} onClick={() => save("cultivation_rates", rates)}>Salvar produção</button></section><section><h2>Dificuldade</h2><label>Vida por fase<input type="number" step="0.01" min="0" max="1" value={health} onChange={(event) => setHealth(Number(event.target.value))} /></label><label>Inimigos iniciais<input type="number" min="20" max="90" value={baseEnemies} onChange={(event) => setBaseEnemies(Number(event.target.value))} /></label><button disabled={mutation.isPending} onClick={() => save("difficulty", { healthPerStage: health, baseEnemies })}>Salvar dificuldade</button></section></div>{message && <p className="success-message">{message}</p>}{mutation.error && <p role="alert" className="form-error">{mutation.error.message}</p>}</GeneticShell>;
}
