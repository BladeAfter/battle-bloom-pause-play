/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { useRef, useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ascendFn } from "@/lib/genetic.functions";
import type { CollectedPlant, GeneticState } from "@/lib/genetic";
import { seeds } from "../../../.lovable/imports/mutant-garden/game.ts";
import {
  rarities,
  elements,
  skill,
  plantStats,
  emptyGenetics,
} from "../../../.lovable/imports/mutant-garden/genetics.ts";
import { PlantPortrait } from "./PlantPortrait";

function attributes(p: CollectedPlant) {
  const i = p.species,
    s = seeds[i]!,
    snapshot = emptyGenetics();
  snapshot.growth[i] = p.geneticStage;
  snapshot.rarity[i] = p.rarity;
  snapshot.implant[i] = p.bioimplant;
  const stats = plantStats(snapshot, i, s[4], s[6]);
  return {
    Nível: p.geneticStage + 1,
    Vida: stats.hp,
    Dano: s[7] * stats.damage,
    "Ataques/s": s[7] && stats.interval ? 1 / stats.interval : 0,
    Alcance: s[5],
    "Intervalo (s)": stats.interval,
    ...(stats.role === "Produção" ? { Energia: Math.round((i === 17 ? 15 : 25) * stats.ability) } : {}),
    ...(i === 19
      ? { Empurrão: Math.min(1.25, 0.5 * stats.ability) }
      : stats.role === "Controle"
        ? {
            "Duração (s)":
              i === 1
                ? Math.min(8, 5 * stats.duration)
                : i === 8
                  ? Math.min(2.2, 1.3 * stats.ability)
                  : Math.min(6, 2 * stats.ability),
          }
        : {}),
    ...(i === 0 ? { "Queima/s": 5 * stats.damage, "Duração (s)": p.rarity ? 6 : 4 } : {}),
    ...(i === 1 ? { "Gelo (s)": Math.min(3, 2 * stats.duration) } : {}),
    ...(i === 2 ? { "Paralisia (%)": p.rarity ? 30 : 20 } : {}),
    ...(i === 3 ? { "Cura/5s": p.rarity ? 20 : 10 } : {}),
    ...(i === 7 ? { "Raio da área": p.rarity ? 1.9 : 1.55 } : {}),
    ...(i === 14 ? { Cura: 22 * stats.ability } : {}),
  };
}
const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export function Ascension({
  state,
  plant,
  refresh,
  close,
}: {
  state: GeneticState;
  plant: CollectedPlant;
  refresh: () => Promise<void>;
  close: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [ids, setIds] = useState([plant.id]);
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState("");
  const run = useServerFn(ascendFn);
  const mutation = useMutation({
    mutationFn: run,
    onSuccess: async (data, variables) => {
      await refresh();
      if (variables.data.action === "fuse") {
        setConfirm(false);
        setResult(data.id);
      } else close();
    },
  });
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  const i = plant.species,
    s = seeds[i]!,
    r = plant.rarity,
    next = rarities[r + 1];
  const protectedPair=new Set(state.plants.map(p=>p.species)).size<=2;
  const available = (p: CollectedPlant) =>
    !(protectedPair&&p.starter) &&
    p.rarity === r &&
    p.species === i &&
    !p.locked &&
    !p.bioimplant &&
    !(p.representative && state.profile.selectedDeck.includes(i));
  const eligible = state.plants.filter(available);
  const chosen = eligible.filter((p) => ids.includes(p.id));
  const before = attributes(plant),
    after: Record<string, number> = next
      ? attributes({
          ...plant,
          rarity: r + 1,
          geneticStage: Math.max(plant.geneticStage, ...chosen.map((p) => p.geneticStage)),
          bioimplant: 0,
        })
      : {};
  function action(action: "select" | "lock" | "unlock" | "fuse") {
    if (!mutation.isPending)
      mutation.mutate({
        data: { request: crypto.randomUUID(), action, ids: action === "fuse" ? ids : [plant.id] },
      });
  }
  return (
    <dialog
      ref={modal}
      className={"ascend rarity-" + (result ? r + 1 : r)}
      onCancel={(e) => {
        e.preventDefault();
        if (!mutation.isPending) close();
      }}
    >
      <button type="button" className="asc-close" aria-label="Fechar" onClick={close}>
        ×
      </button>
      {result ? (
        <div className="asc-success" role="status">
          <small>ASCENSÃO CONCLUÍDA</small>
          <PlantPortrait species={i} rarity={r + 1} large />
          <h2>
            {s[1]} · {next?.name}
          </h2>
          <p>
            Nível {after["Nível"]} · {skill(i, r + 1, s[8])}
          </p>
          <button onClick={close}>Voltar à coleção</button>
        </div>
      ) : (
        <>
          <small>ASCENSÃO ELEMENTAL</small>
          <div className="asc-top">
            <PlantPortrait form={plant.hybridForm} species={i} rarity={r} />
            <div>
              <h2>
                {s[1]} · {rarities[r]!.name}
              </h2>
              <p>
                {elements[i]} · {s[2]} de energia
              </p>
              <p>
                {plant.representative ? "Titular" : "Reserva"} · {plant.locked ? "Bloqueada" : "Desbloqueada"}
              </p>
            </div>
          </div>
          <div className="asc-stat">
            <span>Atributos</span>
            <b>Atual</b>
            <b>{next?.name ?? "Máxima"}</b>
          </div>
          {Object.entries(before).map(([key, n]) => (
            <div className="asc-stat" key={key}>
              <span>{key}</span>
              <b>{fmt(n)}</b>
              <b>{next ? fmt(after[key]!) : "—"}</b>
            </div>
          ))}
          <h3>Habilidades desbloqueadas</h3>
          <p>{skill(i, 0, s[8])}</p>
          {rarities.slice(1, r + 1).map((rank, index) => (
            <p key={rank.name}>
              <b style={{ color: rank.color }}>{rank.name}</b> · {skill(i, index + 1, s[8])}
            </p>
          ))}
          {next && <p style={{ color: next.color }}>Próxima · {skill(i, r + 1, s[8])}</p>}
          {!state.ascensionReady && <p>A fusão será liberada após a atualização do servidor.</p>}
          {state.ascensionReady && !confirm && (
            <div>
              <button onClick={() => action(plant.locked ? "unlock" : "lock")}>
                {plant.locked ? "Desbloquear" : "Bloquear"}
              </button>
              {!plant.representative && <button onClick={() => action("select")}>Tornar titular</button>}
            </div>
          )}
          {state.ascensionReady &&
            next &&
            (!available(plant) ? (
              <p>Para fundir, use uma planta desbloqueada, sem bioimplante e fora da equipe salva.</p>
            ) : (
              <>
                <h3>{confirm ? "Confirmar consumo de três plantas?" : "Escolha mais dois exemplares"}</h3>
                <p>{chosen.length}/3 · Sucesso garantido · Mantém o maior nível</p>
                <div className="fusion-list">
                  {eligible.map((p, index) =>
                    confirm && !ids.includes(p.id) ? null : (
                      <button
                        key={p.id}
                        aria-pressed={ids.includes(p.id)}
                        disabled={confirm || p.id === plant.id || (!ids.includes(p.id) && ids.length === 3)}
                        onClick={() =>
                          setIds(ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...ids, p.id])
                        }
                      >
                        #{index + 1} · Nível {p.geneticStage + 1}
                      </button>
                    ),
                  )}
                </div>
                {confirm ? (
                  <>
                    <button onClick={() => setConfirm(false)}>Cancelar</button>
                    <button
                      className="primary-action"
                      disabled={mutation.isPending || chosen.length !== 3}
                      onClick={() => action("fuse")}
                    >
                      Consumir 3 e ascender
                    </button>
                  </>
                ) : (
                  chosen.length === 3 && (
                    <button className="primary-action" onClick={() => setConfirm(true)}>
                      Revisar fusão
                    </button>
                  )
                )}
              </>
            ))}
          {mutation.error && <p role="alert">{mutation.error.message}</p>}
        </>
      )}
    </dialog>
  );
}
