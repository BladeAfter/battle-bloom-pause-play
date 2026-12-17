import React from "react";
import type { Genome } from "./mutant.ts";
export type Pigments = Pick<Genome, "primary" | "secondary">;
const tones = [
  ["Brasa", "#ff473e"],
  ["Tangerina", "#ff862e"],
  ["Mel", "#ffca43"],
  ["Broto", "#91c838"],
  ["Jade", "#1acc83"],
  ["Laguna", "#26dcd5"],
  ["Geada", "#6cbfff"],
  ["Íris", "#626bff"],
  ["Ametista", "#b063ff"],
  ["Orquídea", "#f654ac"],
  ["Pérola", "#fff6df"],
  ["Obsidiana", "#282437"],
] as const;
function Gem({ color }: { color: string }) {
  return <i aria-hidden="true" style={{ "--pigment": color } as React.CSSProperties} />;
}
export function PigmentButton({ colors, open }: { colors: Pigments; open: () => void }) {
  return (
    <button type="button" className="pigment-button" onClick={open}>
      <Gem color={colors.primary} />
      <Gem color={colors.secondary} />
      Cores
    </button>
  );
}
function Fine({ value, set }: { value: string; set: (v: string) => void }) {
  const bytes = [1, 3, 5].map((k) => parseInt(value.slice(k, k + 2), 16));
  function replace(index: number, n: number) {
    return "#" + bytes.map((v, j) => (j === index ? n : v).toString(16).padStart(2, "0")).join("");
  }
  return (
    <div className="fine-tones">
      {["Vermelho", "Verde", "Azul"].map((label, i) => (
        <label key={label}>
          {label}
          <input
            type="range"
            min={0}
            max={255}
            value={bytes[i]}
            style={{
              background: "linear-gradient(90deg," + replace(i, 0) + "," + replace(i, 255) + ")",
            }}
            onChange={(e) => set(replace(i, e.target.valueAsNumber))}
          />
        </label>
      ))}
    </div>
  );
}
export function Palette({
  draft,
  preview,
  close,
}: {
  draft: Pigments;
  preview: (v: Pigments) => void;
  close: (accept: boolean) => void;
}) {
  const [part, target] = React.useState<keyof Pigments>("primary"),
    [fine, toggle] = React.useState(false);
  const value = draft[part];
  const set = (v: string) => preview({ ...draft, [part]: v });
  React.useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [close]);
  return (
    <div className="console genome pigments" role="group" aria-label="Pigmentos da planta">
      <div className="pigment-targets">
        {(["primary", "secondary"] as const).map((k) => (
          <button
            key={k}
            autoFocus={k === "primary"}
            aria-pressed={part === k}
            onClick={() => target(k)}
          >
            <Gem color={draft[k]} />
            {k === "primary" ? "Flor" : "Caule e folhas"}
          </button>
        ))}
      </div>
      <div className="pigment-label">
        <strong aria-live="polite">
          {fine ? value.toUpperCase() : (tones.find((t) => t[1] === value)?.[0] ?? "Personalizada")}
        </strong>
        <button onClick={() => toggle(!fine)}>{fine ? "Ver paleta" : "Ajuste fino"}</button>
      </div>
      {fine ? (
        <Fine value={value} set={set} />
      ) : (
        <div className="pigment-grid">
          {tones.map(([name, color]) => (
            <button
              key={name}
              aria-label={name}
              aria-pressed={value === color}
              onClick={() => set(color)}
            >
              <Gem color={color} />
            </button>
          ))}
        </div>
      )}
      <div className="pigment-actions">
        <button onClick={() => close(false)}>Cancelar</button>
        <button className="ignite" onClick={() => close(true)}>
          Aplicar cores
        </button>
      </div>
    </div>
  );
}
