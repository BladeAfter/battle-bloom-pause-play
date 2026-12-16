import React from "react";
import { getStageConfig } from "./stages.ts";
export function Campaign({
  level,
  stage,
  onChoose,
}: {
  level: number;
  stage: number;
  onChoose: (i: number) => void;
}) {
  const surface = React.useRef<HTMLDivElement>(null);
  const plane = React.useRef<HTMLDivElement>(null);
  const state = React.useRef({ z: 1, x: 0, y: 0 });
  const pointers = React.useRef(new Map<number, { x: number; y: number }>());
  const pinch = React.useRef(0);
  function update(z: number, px: number, py: number) {
    const old = state.current;
    const next = Math.max(1, Math.min(2.4, z));
    const k = next / old.z;
    const w = surface.current?.clientWidth ?? 0,
      h = surface.current?.clientHeight ?? 0;
    state.current = {
      z: next,
      x: Math.max(w * (1 - next), Math.min(0, px - (px - old.x) * k)),
      y: Math.max(h * (1 - next), Math.min(0, py - (py - old.y) * k)),
    };
    const s = state.current;
    if (plane.current) plane.current.style.transform = `translate(${s.x}px,${s.y}px) scale(${s.z})`;
  }
  React.useEffect(() => {
    const el = surface.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      update(
        state.current.z *
          Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1) * 0.0015),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  const [sector, setSector] = React.useState(Math.floor(stage / 10));
  const first = sector * 10;
  React.useEffect(() => update(1, 0, 0), [sector]);
  const points = [
    [9, 76],
    [29, 70],
    [16, 46],
    [32, 19],
    [44, 42],
    [48, 64],
    [68, 79],
    [86, 57],
    [69, 37],
    [88, 19],
  ];
  const active = getStageConfig(stage);
  return (
    <div className="campaign-board">
      <h2>Campanha</h2>
      <div className="sector-switch">
        <button
          onClick={() => setSector(Math.max(0, sector - 1))}
          disabled={sector === 0}
          aria-label="Setor anterior"
        >
          ←
        </button>
        <span>
          SETOR {sector + 1}
          <small>
            Fases {first + 1}–{first + 10}
          </small>
        </span>
        <button
          onClick={() => setSector(sector + 1)}
          disabled={first + 10 > level}
          aria-label="Próximo setor"
        >
          →
        </button>
      </div>
      <div
        className="map-surface"
        ref={surface}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          e.currentTarget.setPointerCapture(e.pointerId);
          pinch.current = 0;
        }}
        onPointerMove={(e) => {
          const previous = pointers.current.get(e.pointerId);
          if (!previous) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const list = [...pointers.current.values()];
          if (list.length === 2) {
            const a = list[0]!,
              b = list[1]!,
              d = Math.hypot(a.x - b.x, a.y - b.y);
            if (pinch.current) {
              const r = e.currentTarget.getBoundingClientRect();
              update(
                (state.current.z * d) / pinch.current,
                (a.x + b.x) / 2 - r.left,
                (a.y + b.y) / 2 - r.top,
              );
            }
            pinch.current = d;
          } else if (state.current.z > 1) {
            const s = state.current;
            s.x += e.clientX - previous.x;
            s.y += e.clientY - previous.y;
            update(s.z, 0, 0);
          }
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = 0;
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = 0;
        }}
      >
        <div className="map-plane" ref={plane}>
          <img
            src="./bloom/trail.webp"
            alt=""
            draggable={false}
            onError={(e) => {
              e.currentTarget.hidden = true;
              e.currentTarget.style.display = "none";
            }}
          />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {points.slice(1).map(([x, y], i) => (
              <line
                key={i}
                x1={points[i]![0]}
                y1={points[i]![1]}
                x2={x}
                y2={y}
                stroke={first + i < level ? "#dfff73" : "#ffeaba"}
                strokeWidth="3"
                strokeDasharray="2 7"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {points.map(([x, y], i) => {
            const index = first + i,
              config = getStageConfig(index),
              locked = index > level;
            return (
              <button
                key={index}
                style={{ left: x + "%", top: y + "%" }}
                className={"waypoint" + (config.alpha ? " boss" : "")}
                disabled={locked}
                aria-current={index === stage ? "step" : undefined}
                onClick={() => onChoose(index)}
                aria-label={
                  "Fase " +
                  (index + 1) +
                  ", " +
                  (config.alpha ? config.alphaName : config.title) +
                  (locked ? ", bloqueada" : "")
                }
              >
                {index + 1}
              </button>
            );
          })}
        </div>
      </div>
      <div className="destination">
        <small>
          FASE {stage + 1} · {active.alpha ? "ALFA" : "SELECIONADA"}
        </small>
        <strong>{active.alpha ? active.alphaName : active.title}</strong>
      </div>
      <div className="map-tools">
        <button
          aria-label="Diminuir mapa"
          onClick={() =>
            update(
              state.current.z / 1.2,
              (surface.current?.clientWidth ?? 0) / 2,
              (surface.current?.clientHeight ?? 0) / 2,
            )
          }
        >
          −
        </button>
        <button
          aria-label="Ampliar mapa"
          onClick={() =>
            update(
              state.current.z * 1.2,
              (surface.current?.clientWidth ?? 0) / 2,
              (surface.current?.clientHeight ?? 0) / 2,
            )
          }
        >
          +
        </button>
      </div>
    </div>
  );
}
