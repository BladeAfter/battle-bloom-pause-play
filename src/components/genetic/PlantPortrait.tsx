/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { flowerArt } from "../../../.lovable/imports/mutant-garden/botanical.ts";
import type { CSSProperties } from "react";
import { rarities } from "../../../.lovable/imports/mutant-garden/genetics.ts";
import { seeds } from "../../../.lovable/imports/mutant-garden/game.ts";
import { rarityNames, stageNames } from "@/lib/genetic";

export function PlantPortrait({
  species,
  rarity = 0,
  stage = 0,
  large = false,
  form,
}: {
  species: number;
  rarity?: number;
  stage?: number;
  large?: boolean;
  form?: number | null | undefined;
}) {
  const seed = seeds[species]!;
  const cell = form ?? -1;
  return (
    <div
      className={`plant-portrait rarity-${rarity} ${large ? "portrait-large" : ""}`}
      style={{ "--species-color": rarities[rarity]!.color } as CSSProperties}
    >
      <span
        className="plant-sprite"
        role="img"
        aria-label={`${seed[1]}, ${rarityNames[rarity]}, ${stageNames[stage]}`}
        style={species>=22?flowerArt(species):{
          backgroundImage: cell>=0?"url(/bloom/hybrids.webp)":"url(/bloom/plants.webp)",
          backgroundSize: cell>=0?"300% 200%":undefined,
          backgroundPosition: cell>=0?(cell%3)*50+"% "+Math.floor(cell/3)*100+"%":`${(species % 6) * 20}% ${(Math.floor(species / 6) * 100) / 3}%`,
        }}
      />
      {rarity > 0 && (
        <span className="element-dust" aria-hidden="true">
          {Array.from({ length: rarity + 1 }, (_, i) => (
            <i key={i} style={{ rotate: (360 * i) / (rarity + 1) + "deg", animationDelay: -i * 0.37 + "s" }}>
              {rarity === 3 ? ["ᚠ", "ᚱ", "ᚷ", "ᛟ"][i] : ""}
            </i>
          ))}
        </span>
      )}
      <i className="portrait-glow" aria-hidden="true" />
    </div>
  );
}
