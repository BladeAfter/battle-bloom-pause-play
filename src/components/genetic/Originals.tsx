/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { mutantFn } from "@/lib/genetic.functions";
import { Organism } from "../../../.lovable/imports/mutant-garden/organism";
import { analyze, describe, code } from "../../../.lovable/imports/mutant-garden/mutant";
import { rarities } from "../../../.lovable/imports/mutant-garden/genetics";
import { seeds } from "../../../.lovable/imports/mutant-garden/game";
export function Originals({ deck, user }: { deck: number[]; user: string }) {
  const run = useServerFn(mutantFn);
  const query = useQuery({
    queryKey: ["originals", user],
    queryFn: () => run({ data: { id: crypto.randomUUID(), action: "list", slot: -1 } }),
    retry: false,
  });
  const equip = useMutation({
    mutationFn: ({ id, slot }: { id: string; slot: number }) =>
      run({ data: { action: "equip", id, slot } }),
    onSuccess: () => query.refetch(),
  });
  if (!query.data?.items.length) return null;
  return (
    <details className="originals">
      <summary>
        Gênese Mutante · {query.data.items.length} criações ·{" "}
        {query.data.items.find((m) => m.slot >= 0)?.name ?? "Escolher titular"}
      </summary>
      <p>
        Uma criação pode substituir uma planta na equipe salva. Retire a criação para restaurar essa
        vaga.
      </p>
      {equip.error && <p role="alert">Não foi possível alterar a formação.</p>}
      <div className="plant-collection-grid">
        {query.data.items.map((m) => {
          const s = analyze(m, m.xp, m.rank),
            r = rarities[m.rank]!;
          return (
            <article
              key={m.id}
              className={"collection-plant rarity-" + m.rank + (m.slot >= 0 ? " selected" : "")}
            >
              <Organism genes={m} />
              <small>Criação Original · {r.name}</small>
              <h2 style={{ color: r.color }}>
                <span translate="no">{m.name}</span> · Nv. {s.level}
              </h2>
              <p>
                {describe(m)} · {s.hp} PV · {s.damage} dano · {s.energy} energia
              </p>
              <small>{code(m)}</small>
              <select
                aria-label={"Vaga de " + m.name}
                value={m.slot}
                disabled={equip.isPending}
                onChange={(e) => equip.mutate({ id: m.id, slot: Number(e.target.value) })}
              >
                <option value={-1}>Fora da equipe</option>
                {deck.map((i, j) => (
                  <option key={j} value={j}>
                    {j + 1} · Substituir {seeds[i]![1]}
                  </option>
                ))}
              </select>
            </article>
          );
        })}
      </div>
    </details>
  );
}
