/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import "./starterRoster.css";
import "./glasshouse.css";
import { Clock3, LockKeyhole, Sprout, LoaderCircle } from "lucide-react";
import { locale } from "../../../.lovable/imports/mutant-garden/language";
import {Originals} from "./Originals";
import { Ascension } from "./Ascension";
import {skill} from "../../../.lovable/imports/mutant-garden/genetics.ts";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { seeds } from "../../../.lovable/imports/mutant-garden/game.ts";
import { geneticStateQuery } from "@/lib/genetic-query";
import { rarityNames, stageNames } from "@/lib/genetic";
import { claimCultivationFn, equipBioimplantFn, metamorphoseGeneticFn, updateDeckFn, updateIdentityFn } from "@/lib/genetic.functions";
import { GeneticShell } from "./GeneticShell";
import { PlantPortrait } from "./PlantPortrait";
import type { CollectedPlant } from "@/lib/genetic";

function useGeneticPage() {
  const query = useSuspenseQuery(geneticStateQuery());
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["genetic-state"] });
  return { state: query.data, refresh };
}

function MutationMessage({ error }: { error: Error | null }) {
  return error ? <p role="alert" className="form-error">{error.message}</p> : null;
}

export function CollectionPage() {
  const { state, refresh } = useGeneticPage();
  return <Herbarium key={state.profile.userId} state={state} refresh={refresh}/>;
}

function Herbarium({state,refresh}: ReturnType<typeof useGeneticPage>) {
  const groups = new Map<number, CollectedPlant[]>();
  for (const plant of state.plants) {
    if (!seeds[plant.species]) continue;
    const copies = groups.get(plant.species) ?? [];
    if (plant.representative) copies.unshift(plant);
    else copies.push(plant);
    groups.set(plant.species, copies);
  }
  const [draft, setDraft] = useState<number[]>();
  const deck = [...new Set(draft ?? state.profile.selectedDeck)].filter(i => groups.get(i)?.[0]?.representative);
  const [chosen, choose] = useState<Record<number,string>>({});
  const [focused,setFocus] = useState<CollectedPlant>();
  const updateDeck = useServerFn(updateDeckFn);
  const equip = useServerFn(equipBioimplantFn);
  const mutation = useMutation({ mutationFn: updateDeck, onSuccess: refresh });
  const implantMutation = useMutation({ mutationFn: equip, onSuccess: refresh });
  return (
    <GeneticShell state={state} active="Coleção">
      <section className="herbarium">
        <header className="grove">
          <h1>Coleção de plantas</h1>
          <div className="starterRoster">{Array.from({length:6},(_,j)=>{
            const plant = groups.get(deck[j]!)?.[0];
            return plant ? <PlantPortrait key={j} species={plant.species} form={plant.hybridForm} rarity={plant.rarity} stage={plant.geneticStage}/> : <Link key={j} to="/loja" aria-label="Loja">+</Link>;
          })}</div>
          <div className="groveTeam"><span>Equipe: <b>{deck.length}/6</b></span>
            <button disabled={deck.length<2 || mutation.isPending} onClick={()=>mutation.mutate({data:{deck}})}>Salvar equipe</button>
          </div>
        </header>
        <Originals user={state.profile.userId} deck={state.profile.selectedDeck}/>
        <MutationMessage error={mutation.error ?? implantMutation.error} />
        {focused && <Ascension state={state} plant={focused} refresh={refresh} close={()=>setFocus(undefined)}/>}
        <div className="guardianGallery">
          {[...groups].map(([species,copies])=>{
            const mine=state.mining?.flowers[species];
            const index=Math.max(0,copies.findIndex(p=>p.id===chosen[species]));
            const plant=copies[index]!;
            const seed=seeds[species]!;
            const selected=deck.includes(species);
            const cycle=(delta:number)=>choose({...chosen,[species]:copies[(index+delta+copies.length)%copies.length]!.id});
            return <article key={species} className={`guardian rarity-${plant.rarity}`}>
              <button className="guardianArt" onClick={()=>setFocus(plant)}>
                <small>{rarityNames[plant.rarity]}</small>
                <PlantPortrait form={plant.hybridForm} species={species} rarity={plant.rarity} stage={plant.geneticStage}/>
                <h2>{["Presa de Carvão","Presa Dupla","Quimera Instável","Vapor","Dragão de Vapor","Espinho de Plasma"][plant.hybridForm??-1]??seed[1]}</h2>
                <span>Nível {plant.geneticStage+1} · {seed[2]} energia</span>
              </button>
              {mine&&plant.representative&&<small style={{color:"#98f6cb",textAlign:"center"}}>{mine.daily} EP/{locale().startsWith("pt")?"dia":"day"} · {mine.fragments} {locale().startsWith("pt")?"fragmentos":"shards"}</small>}
              {copies.length>1&&<div className="copyWheel">
                <button aria-label="Anterior" onClick={()=>cycle(-1)}>‹</button>
                <span>{plant.representative?"Titular":"Reserva"}<br/>{index+1}/{copies.length}</span>
                <button aria-label="Próxima" onClick={()=>cycle(1)}>›</button>
              </div>}
              <button className="joinTeam" aria-pressed={selected} disabled={!plant.representative||mutation.isPending||(!selected&&deck.length>=6)}
                onClick={()=>setDraft(selected?deck.filter(i=>i!==species):[...deck,species])}>
                {!plant.representative?"Reserva":selected?"Remover da equipe":"Adicionar à equipe"}
              </button>
              <details>
                <summary>{plant.locked?"Bloqueada · ":""}{plant.starter?"Guardiões iniciais": "Detalhes"}</summary>
                <p>{skill(species,plant.rarity,seed[8])}</p>
                <button onClick={()=>setFocus(plant)}>Ascensão Elemental</button>
                <button disabled={plant.bioimplant>=3||state.profile.bioimplants<1||implantMutation.isPending} onClick={()=>implantMutation.mutate({data:{collectionId:plant.id}})}>Bioimplantes {plant.bioimplant}/3 · instalar</button>
                <Link to="/metamorfose">Fortalecer espécie</Link>
              </details>
            </article>
          })}
        </div>
      </section>
    </GeneticShell>
  );
}

export function MetamorphosisPage() {
  const { state, refresh } = useGeneticPage();
  const metamorphose = useServerFn(metamorphoseGeneticFn);
  const mutation = useMutation({ mutationFn: metamorphose, onSuccess: refresh });
  return (
    <GeneticShell state={state} active="Metamorfose">
      <section className="section-heading"><small>CINCO ESTÁGIOS DE VIDA</small><h1>Metamorfose</h1><p>Escolha o titular na coleção para subir seu nível independentemente da classificação. Cada estágio melhora vida, ataque, velocidade e a habilidade da espécie.</p></section>
      <MutationMessage error={mutation.error} />
      <div className="metamorphosis-list">{state.plants.filter(p=>p.representative).map((plant) => { const stage = plant.geneticStage; const next = stage + 1; const dna = state.evolutionCosts.dna[stage] ?? 0; const energy = state.evolutionCosts.bioenergy[stage] ?? 0; const cores = state.evolutionCosts.cores[stage] ?? 0; return <article className={`metamorphosis-plant rarity-${plant.rarity}`} key={plant.id}><PlantPortrait form={plant.hybridForm} species={plant.species} rarity={plant.rarity} stage={stage} large /><div className="metamorphosis-info"><small>{rarityNames[plant.rarity]} · {seeds[plant.species]![0]}</small><h2>{seeds[plant.species]![1]}</h2><div className="genetic-stages">{stageNames.map((name, index) => <span className={index <= stage ? "complete" : ""} key={name}><i>{index + 1}</i>{name}</span>)}</div><p>{seeds[plant.species]![8]}</p></div><div className="evolution-cost">{stage >= 4 ? <><b>Nível máximo</b><span>A espécie alcançou sua forma máxima.</span></> : <><small>PRÓXIMA FORMA: {stageNames[next]}</small><b>{dna} DNA + {energy} Bioenergia{cores ? ` + ${cores} Núcleos Alfa` : ""}</b><button className="primary-action" disabled={mutation.isPending || state.profile.dnaSamples < dna || state.profile.bioenergia < energy || state.profile.alphaCores < cores} onClick={() => mutation.mutate({ data: { collectionId: plant.id } })}>Realizar metamorfose</button></>}</div></article>})}</div>
    </GeneticShell>
  );
}

export function CultivationPage() {
  const { state, refresh } = useGeneticPage();
  const claim = useServerFn(claimCultivationFn);
  const mutation = useMutation({ mutationFn: claim, onSuccess: refresh });
  const { rate, pending, hours, remainingHours } = state.cultivation;
  const locked = !rate;
  const elapsed = locked ? 0 : hours;
  const progress = elapsed * 100 / 8;
  const elapsedMinutes = Math.floor(elapsed * 60);
  const clock = [Math.floor(elapsedMinutes / 60), elapsedMinutes % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
  const format = (value: number) => value.toLocaleString(locale(), { maximumFractionDigits: 2 });
  return (
    <GeneticShell state={state} active="Cultivo">
      <div className="glasshouse">
        <section className="ghVault">
          <header className="ghScene">
            <small>PRODUÇÃO AUTÔNOMA</small>
            <h1>Estufa</h1>
            <p>Derrote novos Alfas para aumentar a produção.</p>
          </header>
          <div className="ghAlpha">
            <div className="ghCrest" aria-hidden="true">
              <img src="/bloom/mission-2.webp" alt="" />
              {locked && <LockKeyhole size={22} />}
            </div>
            <div>
              <small>ÚLTIMO CHEFE DERROTADO</small>
              <h2>{state.profile.lastBoss ? `Fase ${state.profile.lastBoss}` : "Nenhum Alfa derrotado"}</h2>
              {locked ? <p>Derrote o Alfa da fase 10 para iniciar a produção.</p>
                : <p><strong>{format(rate)}</strong> Biomoedas por hora</p>}
            </div>
          </div>
          <div className="ghYield">
            <div className="ghTreasure">
              <img src="/bloom/mission-3.webp" alt="" />
              <div>
                <small>PRONTO PARA RESGATE</small>
                <b>{format(pending)}</b>
                <span>Biomoedas</span>
              </div>
            </div>
            <div className="ghClock">
              <Clock3 size={15} aria-hidden="true" />
              <span>{clock} / 08:00</span>
              <strong>{Math.floor(progress)}%</strong>
            </div>
            <div className="ghTank" role="progressbar" aria-label="Biomoedas" aria-valuemax={8} aria-valuenow={elapsed}>
              <i style={{ width: progress + "%" }} />
            </div>
            {!locked && <p>{remainingHours > 0 ? `${format(remainingHours)}h até a capacidade máxima` : "Capacidade máxima atingida"}</p>}
            <button disabled={!pending || mutation.isPending} onClick={() => mutation.mutate({ data: undefined })}>
              {mutation.isPending ? <LoaderCircle className="ghSpin" /> : locked ? <LockKeyhole /> : <Sprout />}
              Resgatar cultivo
            </button>
            <MutationMessage error={mutation.error} />
          </div>
        </section>
        <section className="ghLog">
          <header>
            <img src="/bloom/garden-missions.webp" alt="" />
            <h2>Histórico de recompensas</h2>
          </header>
          {state.claims.length ? state.claims.map((claim) => (
            <div className="ghEntry" key={claim.id}>
              <img src="/bloom/mission-3.webp" alt="" />
              <div>
                <strong>+{format(claim.amount)} Biomoedas</strong>
                <p>Alfa da fase {claim.bossStage} · {format(claim.hours)}h</p>
              </div>
              <time dateTime={claim.claimedAt}>{new Date(claim.claimedAt).toLocaleString(locale(), {dateStyle: "short", timeStyle: "short"})}</time>
            </div>
          )) : <p>Nenhum resgate realizado ainda.</p>}
        </section>
      </div>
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
