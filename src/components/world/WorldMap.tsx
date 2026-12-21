/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import {lite} from "@/lib/graphics";
import { useEffect, useRef, useState, type ReactNode, type MutableRefObject } from "react";
import type { World } from "@/lib/exploration.functions";
import { atlasEffects, places } from "./atlas";
import { fullscreen, supportsFullscreen } from "./scene";
import "./world.css";

type Camera = { x: number; y: number; z: number };
export const homeCamera = { x: 0.5, y: 0.47, z: 1 };
type MapEvent = {
  id: string;
  name: string;
  x: number;
  y: number;
  from: string;
  until: string;
  mode: number;
  icon: string;
};
export function WorldMap({
  world: w,
  labels,
  division,
  open,
  close,
  children,
  camera,
  events = [],
}: {
  world: World;
  labels: string[];
  division: string;
  open: (mode: number) => void;
  close: () => void;
  children: ReactNode;
  camera: MutableRefObject<Camera>;
  events?: MapEvent[];
}) {
  const viewport = useRef<HTMLDivElement>(null),
    fx = useRef<HTMLCanvasElement>(null);
  const [size, resize] = useState<[number, number]>([360, 640]);
  const [cam, setCam] = useState(camera.current),
    [target, focus] = useState(-1),
    [drawer, show] = useState(0),
    [smooth, ease] = useState(false);
  const [low, reduce] = useState(() => {
    const fallback =
      lite() || matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.hardwareConcurrency <= 2;
    try {
      return fallback || localStorage.getItem("bloom.world.reduced") === "1";
    } catch {
      return fallback;
    }
  });
  const touch = useRef(new Map<number, number[]>()),
    moved = useRef(false),
    travel = useRef<number | undefined>(undefined);
  const [W, H] = size;
  const base = Math.max(W, Math.min(H * 0.75, W * 1.2));
  const width = base * cam.z,
    height = (width * 4) / 3;
  const bound = (x: number, size: number, frame: number) =>
    Math.max(Math.min(0, frame - size), Math.min(Math.max(0, frame - size), frame / 2 - size * x));
  const X = bound(cam.x, width, W),
    Y = height < H ? (H - height) / 2 : bound(cam.y, height, H);
  const now = Date.parse(w.now),
    r = w.raid;
  const ready = w.runs.filter((e) => Date.parse(e.due) <= now).length;
  const marks = [
    ready > 0,
    w.peak < w.rules.floors,
    r.hp > 0 && (r.hits < w.rules.attempts || r.battle?.state === "active"),
    w.production > 0,
    false,
    !!w.role && w.raidSum >= 1000,
    w.finds.some((f) => now - Date.parse(f.at) < 86400000),
    !!w.patrol?.cycles,
  ];
  const notes = [
    ready ? "✓ " + ready : w.runs.length + "/" + w.slots,
    "↑ " + (w.duel?.floor ?? Math.min(w.peak + 1, w.rules.floors)),
    r.hp > 0 ? Math.floor(r.minutes / 60) + "h " + (r.minutes % 60) + "m" : "✓",
    w.production ? "+" + w.production + " XP" : "",
    division,
    w.clans.find((c) => c.clan === w.clan)?.title ?? "",
    new Set(w.finds.map((f) => f.s)).size || "",
    w.patrol?.started ? w.patrol.cycles + "/" + w.patrol.limit : "",
  ];
  useEffect(() => {
    const el = viewport.current!;
    const observer = new ResizeObserver(() => resize([el.clientWidth, el.clientHeight]));
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearTimeout(travel.current);
    };
  }, []);
  useEffect(() => lite() ? undefined : atlasEffects(fx.current!, w, marks, low), [w, low]);
  function move(x: number, y: number, z: number, animate = false) {
    const k = Math.min(2.55, Math.max(1, z)),
      ww = base * k,
      hh = (ww * 4) / 3;
    const next = { x: (W / 2 - bound(x, ww, W)) / ww, y: (H / 2 - bound(y, hh, H)) / hh, z: k };
    ease(animate && !low);
    setCam(next);
    camera.current = next;
  }
  function zoom(factor: number, x = W / 2, y = H / 2, dx = 0, dy = 0, animate = false) {
    if (target >= 0) return;
    // A pointer pair can generate multiple deltas between React renders.
    const last = camera.current;
    const k = Math.max(1, Math.min(2.55, last.z * factor));
    const ww = base * last.z,
      hh = (ww * 4) / 3;
    const left = bound(last.x, ww, W),
      top = hh < H ? (H - hh) / 2 : bound(last.y, hh, H);
    move(
      (x - left - dx) / ww + (W / 2 - x) / (base * k),
      (y - top - dy) / hh + ((H / 2 - y) * 0.75) / (base * k),
      k,
      animate,
    );
  }
  function visit(i: number, x: number, y: number) {
    if (target >= 0) return;
    touch.current.clear();
    show(0);
    focus(i);
    ease(!low);
    setCam({ x, y, z: Math.min(2.7, cam.z * 1.6) });
    travel.current = window.setTimeout(() => open(i), low ? 0 : 480);
  }
  function pinch() {
    const pts = Array.from(touch.current.values());
    const [a, b] = [pts[0]!, pts[1] ?? pts[0]!];
    return {
      x: (a[0]! + b[0]!) / 2,
      y: (a[1]! + b[1]!) / 2,
      dist: Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!),
    };
  }
  return (
    <div
      role="dialog"
      aria-label="Exploração"
      aria-modal="true"
      className={"worldMap" + (low ? " still" : "")}
    >
      <div
        className="worldView"
        ref={viewport}
        onWheel={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          zoom(Math.exp(-e.deltaY * 0.002), e.clientX - b.left, e.clientY - b.top);
        }}
        onPointerDown={(e) => {
          if (target >= 0) return;
          const m = touch.current;
          if (!m.size) moved.current = false;
          else moved.current = true;
          m.set(e.pointerId, [e.clientX, e.clientY]);
          (e.target as Element).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!touch.current.has(e.pointerId)) return;
          const p = pinch(),
            prev = touch.current.get(e.pointerId)!;
          if (!moved.current && Math.hypot(e.clientX - prev[0]!, e.clientY - prev[1]!) < 5) return;
          moved.current = true;
          touch.current.set(e.pointerId, [e.clientX, e.clientY]);
          const q = pinch(),
            b = e.currentTarget.getBoundingClientRect();
          zoom(p.dist ? q.dist / p.dist : 1, q.x - b.left, q.y - b.top, q.x - p.x, q.y - p.y);
        }}
        onLostPointerCapture={(e) => touch.current.delete(e.pointerId)}
        onPointerCancel={(e) => touch.current.delete(e.pointerId)}
        onPointerUp={(e) => touch.current.delete(e.pointerId)}
        onClickCapture={(e) => {
          if (moved.current && e.detail) e.stopPropagation();
        }}
      >
        <div
          className="terrain"
          style={{
            maskImage:
              height < H
                ? "linear-gradient(transparent,black 5%,black 89%,transparent)"
                : undefined,
            width,
            height,
            transform: "translate3d(" + X + "px," + Y + "px,0)",
            transition: smooth ? "all .5s cubic-bezier(.27,.69,.31,1)" : "none",
          }}
        >
          <canvas
            ref={fx}
            style={{
              width: base,
              height: (base * 4) / 3,
              transformOrigin: "0 0",
              transform: "scale(" + cam.z + ")",
              transition: smooth ? "transform .5s cubic-bezier(.27,.69,.31,1)" : "none",
            }}
          />
          {places.map(([u, v, label], i) => {
            const edge = Math.min(78, Math.max(58, W * 0.165 + 2));
            const center = u * width;
            const pos =
              cam.z === 1 && W < height && height <= H + 1
                ? Math.max(edge - X, Math.min(W - edge - X, center))
                : center;
            return (
              <button
                className={"worldPlace" + (target === i ? " arriving" : "")}
                key={i}
                aria-label={labels[i]}
                onClick={() => visit(i, u, v)}
                style={{
                  left: pos,
                  top: label * height,
                  height: Math.max(63, (label - v) * height + 39),
                }}
              >
                <span>
                  {labels[i]}
                  {marks[i] && <i />}
                </span>
                {!!notes[i] && <small>{notes[i]}</small>}
              </button>
            );
          })}
          {events
            .filter((e) => Date.parse(e.from) <= now && now < Date.parse(e.until))
            .map((e) => (
              <button
                className="worldPlace"
                key={e.id}
                style={{ left: e.x * width, top: e.y * height }}
                onClick={() => visit(e.mode, e.x, e.y)}
              >
                <img width="54" src={e.icon} alt="" />
                <span>{e.name}</span>
              </button>
            ))}
        </div>
        <div
          className="worldFringe"
          aria-hidden
          style={{
            transform: "translate(" + (0.5 - cam.x) * 27 + "px," + (0.5 - cam.y) * 20 + "px)",
          }}
        >
          <svg width="100%" height="100%" aria-hidden>
            <defs>
              <linearGradient id="canopy" x2="0.6" y2="1">
                <stop stopColor="#092222" />
                <stop offset="1" stopColor="#41843a" />
              </linearGradient>
              <g id="fern">
                <path d="M0 0Q-3 34 82 62Q76 6 0 0" fill="url(#canopy)" />
                <path d="M0 0Q45 21 82 62Q55 22 0 0" fill="#94bb48" opacity=".55" />
              </g>
            </defs>
            {[0, 1, 2, 3].map((i) => (
              <g
                key={i}
                transform={`translate(${i % 2 ? W + 30 : 0} ${i > 1 ? H + 30 : 0}) scale(${i % 2 ? -1 : 1} ${i > 1 ? -1 : 1})`}
              >
                <g className="canopy">
                  <use href="#fern" transform="rotate(-24) scale(.9)" />
                  <use href="#fern" transform="rotate(39) scale(.87)" />
                  <use href="#fern" transform="rotate(11) scale(.52)" />
                </g>
              </g>
            ))}
          </svg>
        </div>
      </div>
      <div className="atlasBar">
        <button onClick={close} aria-label="Fechar">
          ×
        </button>
        <b>
          Exploração <small>◆ {w.xp} XP</small>
        </b>
        <button onClick={() => open(8)} aria-label="Check-in">
          <img width="36" src="/bloom/checkin.webp" alt="" />
          {w.checkin && !w.checkin.claimed && <i />}
        </button>
      </div>
      <div className="atlasTools">
        <button aria-label="Menu" onClick={() => show(1)}>
          ☰
        </button>
        <button aria-label="Objetivos" onClick={() => show(2)}>
          <img width="33" src="/bloom/garden-missions.webp" alt="" />
          {((w.dayCount >= 2 && !w.daily) || (w.weekCount >= 10 && !w.weekly)) && <i />}
        </button>
        <button aria-label="Zoom −" onClick={() => zoom(0.78, W / 2, H / 2, 0, 0, true)}>
          −
        </button>
        <button aria-label="Centralizar" onClick={() => move(0.5, 0.47, 1, true)}>
          ◎
        </button>
        <button aria-label="Zoom +" onClick={() => zoom(1.28, W / 2, H / 2, 0, 0, true)}>
          +
        </button>
      </div>
      {!!drawer && (
        <div className="worldScrim" onClick={() => show(0)}>
          <section className="worldSheet" onClick={(e) => e.stopPropagation()}>
            <button className="sheetExit" onClick={() => show(0)} aria-label="Fechar">
              ×
            </button>
            {drawer === 1 ? (
              <>
                <h3>Exploração</h3>
                {labels.map((name, i) => (
                  <button className="quickWay" key={i} onClick={() => open(i)}>
                    {name} ›
                  </button>
                ))}
                {supportsFullscreen() && (
                  <button onClick={() => fullscreen(true)} aria-label="Tela cheia">
                    ⛶
                  </button>
                )}{" "}
                <button
                  aria-pressed={low}
                  onClick={() => {
                    reduce(!low);
                    try {
                      localStorage.setItem("bloom.world.reduced", low ? "0" : "1");
                    } catch {
                      /* Restricted WebView */
                    }
                  }}
                >
                  Reduzir efeitos {low ? "✓" : ""}
                </button>
              </>
            ) : (
              children
            )}
          </section>
        </div>
      )}
    </div>
  );
}
