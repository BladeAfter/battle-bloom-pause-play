import {lite} from "../../../src/lib/graphics";
import React from "react";
import { flowerArt } from "./botanical";
// Perspective projection keeps the paired strands on opposite sides of each rung.
function SeedHelix() {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const el = ref.current!,
      ctx = el.getContext("2d");
    if (!ctx) return;
    const reduced = lite() || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0,
      last = -100;
    function paint(c: CanvasRenderingContext2D, ms: number) {
      if (!reduced) frame = requestAnimationFrame((t) => paint(c, t));
      if (ms - last < 40) return;
      last = ms;
      c.clearRect(0, 0, 300, 260);
      c.globalCompositeOperation = "lighter";
      const t = ms * 0.001;
      for (let i = 0; i < 23; i++) {
        const y = 20 + i * 10,
          a = i * 0.29 + t * 1.3,
          dx = 50 * Math.cos(a);
        c.globalAlpha = Math.min(1, (i + 1) / 5, (23 - i) / 5);
        c.strokeStyle = "#95ffda85";
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(150 - dx, y);
        c.lineTo(150 + dx, y);
        c.stroke();
        for (const side of [-1, 1]) {
          const z = side * Math.sin(a),
            size = 5 + 2 * z,
            x = 150 + dx * side;
          const color = side < 0 ? "#ffab2c" : "#36ffe1";
          c.shadowBlur = 14;
          c.shadowColor = color;
          c.fillStyle = color;
          c.beginPath();
          c.arc(x, y, size, 0, Math.PI * 2);
          c.fill();
          c.shadowBlur = 0;
          c.fillStyle = "#fff9df";
          c.beginPath();
          c.arc(x - 1, y - 1, size * 0.48, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    paint(ctx, 0);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} width={300} height={260} aria-hidden="true" />;
}
export function Guardians({ begin }: { begin: () => Promise<void> }) {
  const [pending, wait] = React.useState(false),
    [failed, fail] = React.useState(false);
  return (
    <div className="awakening" role="dialog" aria-modal="true" aria-labelledby="guardianTitle">
      <div className="firstScene">
        <div className="firstHeading">
          <img draggable={false} src="./bloom/lite/mutabloom.webp" alt="Muta Bloom" />
          <h2 id="guardianTitle">Seus primeiros guardiões</h2>
          <p>Toda grande evolução começa com uma única semente.</p>
        </div>
        <SeedHelix />
        <div className="firstStage">
          {[0, 5].map((i) => (
            <div key={i} className={"firstSpirit " + (i ? "sunLotus" : "fireEmber")}>
              <div className="firstGlow" />
              <div className="firstGuardian" style={flowerArt(i)} />
              {Array.from({ length: 16 }, (_, n) => (
                <i
                  key={n}
                  style={{
                    left: 6 + ((n * 31) % 88) + "%",
                    animationDelay: -n * 0.23 + "s",
                    animationDuration: 2 + (n % 5) * 0.55 + "s",
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="firstWords">
          <div>
            <h3 translate="no">Ember</h3>
            <b>O poder do fogo</b>
            <p>Ataca e queima inimigos por 4 segundos.</p>
          </div>
          <div>
            <h3 translate="no">Lotus</h3>
            <b>A fonte de energia</b>
            <p>Gera 25 de energia a cada 12 segundos.</p>
          </div>
        </div>
        <div className="firstStart">
          <b>Dois guardiões. Um destino.</b>
          <button
            autoFocus
            disabled={pending}
            onClick={async () => {
              wait(true);
              fail(false);
              try {
                await begin();
              } catch {
                fail(true);
                wait(false);
              }
            }}
          >
            {pending ? "Sincronizando o jardim…" : "Comece sua aventura"}
          </button>
          {failed && <p role="alert">Não foi possível salvar. Tente novamente.</p>}
        </div>
      </div>
    </div>
  );
}
