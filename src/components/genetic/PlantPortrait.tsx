import type { CSSProperties } from "react";
import atlas from "@/assets/mutant-plant-atlas.png.asset.json";
import { seeds } from "../../../.lovable/imports/mutant-garden/game.ts";
import { rarityNames, stageNames } from "@/lib/genetic";

export function PlantPortrait({ species, rarity = 0, stage = 0, large = false }: { species: number; rarity?: number; stage?: number; large?: boolean }) {
  const seed = seeds[species]!;
  return (
    <div className={`plant-portrait rarity-${rarity} ${large ? "portrait-large" : ""}`} style={{ "--species-color": `var(--rarity-${rarity})` } as CSSProperties}>
      <span
        className="plant-sprite"
        role="img"
        aria-label={`${seed[1]}, ${rarityNames[rarity]}, ${stageNames[stage]}`}
        style={{ backgroundImage: `url(${atlas.url})`, backgroundPosition: `${(species % 6) * 20}% ${Math.floor(species / 6) * 100 / 3}%` }}
      />
      <i className="portrait-glow" aria-hidden="true" />
    </div>
  );
}
