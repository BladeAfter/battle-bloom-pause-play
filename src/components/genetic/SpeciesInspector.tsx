/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { useEffect, useRef } from "react";
import { rarityNames, stageNames } from "@/lib/genetic";
import { seeds } from "../../../.lovable/imports/mutant-garden/game.ts";
import { PlantModelViewer } from "./PlantModelViewer";

export function SpeciesInspector({
  species,
  rarity,
  stage,
  onClose,
}: {
  species: number;
  rarity: number;
  stage: number;
  onClose: () => void;
}) {
  const seed = seeds[species]!;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, []);
  return (
    <dialog ref={dialog} className="model-dialog" aria-label={seed[1]} onCancel={onClose}>
      <section
        className={`model-inspector rarity-${rarity}`}
        aria-label={`Apresentação de ${seed[1]}`}
      >
        <button className="model-close" onClick={onClose} aria-label="Fechar modelo">
          ×
        </button>
        <PlantModelViewer species={species} name={seed[1]} />
        <aside>
          <h2>
            {seed[1]} <small>{seed[0]}</small>
          </h2>

          <dl>
            <div>
              <dt>Classificação</dt>
              <dd>{rarityNames[rarity]}</dd>
            </div>
            <div>
              <dt>Nível</dt>
              <dd>{stage + 1}</dd>
            </div>
            <div>
              <dt>Estágio Genético</dt>
              <dd>{stageNames[stage]}</dd>
            </div>
          </dl>
          <p>{seed[8]}</p>
          <span className="model-form-note">
            A apresentação mostra a forma genética completa; a batalha usa o estágio e a raridade
            atuais.
          </span>
        </aside>
      </section>
    </dialog>
  );
}
