import type { CSSProperties } from "react";
import { rarities } from "../../../.lovable/imports/mutant-garden/genetics.ts";
import { seeds } from "../../../.lovable/imports/mutant-garden/game.ts";
import { rarityNames, stageNames } from "@/lib/genetic";

export function PlantPortrait({
  species,
  rarity = 0,
  stage = 0,
  large = false,
}: {
  species: number;
  rarity?: number;
  stage?: number;
  large?: boolean;
}) {
  const seed = seeds[species]!;
  return (
    <div
      className={`plant-portrait rarity-${rarity} ${large ? "portrait-large" : ""}`}
      style={{ "--species-color": rarities[rarity]!.color } as CSSProperties}
    >
      <span
        className="plant-sprite"
        role="img"
        aria-label={`${seed[1]}, ${rarityNames[rarity]}, ${stageNames[stage]}`}
        style={{
          backgroundImage: "url(/bloom/plants.webp)",
          backgroundPosition: `${(species % 6) * 20}% ${(Math.floor(species / 6) * 100) / 3}%`,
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
