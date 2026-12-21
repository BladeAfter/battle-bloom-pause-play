import { type Game, lane, count } from "./game";
import { flowerCell } from "./botanical";
import { colors } from "./colors";
export { colors };
const url = "./garden-renderer.js?v=RENDERER_VERSION";
export function garden() {
  const canvas = document.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  let gl: HTMLCanvasElement | undefined,
    renderer: ReturnType<typeof import("./garden").garden> | undefined;
  let loading = false,
    failed = false,
    wanted = false;
  function drop() {
    const old = renderer;
    renderer = undefined;
    gl?.remove();
    gl = undefined;
    old?.dispose();
  }
  function load() {
    if (loading || failed || renderer) return;
    if (typeof WebGL2RenderingContext === "undefined") {
      failed = true;
      return;
    }
    loading = true;
    import(url)
      .then((mod) => {
        if (!wanted) return;
        const element = document.createElement("canvas");
        element.style.pointerEvents = "none";
        element.hidden = true;
        gl = element;
        element.addEventListener("webglcontextlost", () => {
          if (gl === element) {
            failed = true;
            gl.remove();
            gl = undefined;
            renderer = undefined;
          }
        });
        renderer = mod.garden(element);
        canvas.after(element);
      })
      .catch(() => {
        failed = true;
        drop();
      })
      .finally(() => (loading = false));
  }
  const images = new Map<string, HTMLImageElement>();
  function sprite(
    name: string,
    index: number,
    cols: number,
    rows: number,
    x: number,
    y: number,
    size: number,
    enemy = false,
  ) {
    let img = images.get(name);
    if (!img) {
      img = new Image();
      img.src = "./bloom/lite/" + name + ".webp";
      images.set(name, img);
    }
    if (!img.naturalWidth) {
      ctx.fillStyle = enemy ? "#db694b" : "#8cf481";
      ctx.beginPath();
      ctx.arc(x, y, size * 0.32, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const w = img.naturalWidth / cols,
      h = img.naturalHeight / rows;
    ctx.drawImage(
      img,
      (index % cols) * w,
      Math.floor(index / cols) * h,
      w,
      h,
      x - size / 2,
      y - size / 2,
      size,
      size,
    );
  }
  let sx = 1,
    sy = 1,
    center = 0,
    hover = [-1, -1];
  function pick(x: number, y: number) {
    return [Math.round((x - innerWidth / 2) / sx + 4), Math.round((y - center) / sy + 2)];
  }
  canvas.onpointermove = (e) => (hover = pick(e.clientX, e.clientY));
  canvas.onpointerleave = () => (hover = [-1, -1]);
  const lawn = document.getElementById("lawn")!;
  // Observe controls only when laid out, never force layout on every WebGL frame.
  let topEdge = 0,
    handEdge = 0;
  const observer =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
          const hud = document.querySelector(".battle-hud");
          const hand = document.querySelector(".hand");
          if (!hud || !hand) return;
          topEdge = Math.max(
            hud.getBoundingClientRect().bottom,
            document.querySelector(".base-health")?.getBoundingClientRect().bottom ?? 0,
          );
          handEdge = hand.getBoundingClientRect().top;
        });
  function observeBattle(el: HTMLElement | null) {
    observer?.disconnect();
    topEdge = handEdge = 0;
    if (!el) return;
    observer?.observe(el);
    document
      .querySelectorAll(".battle-hud,.base-health,body")
      .forEach((node) => observer?.observe(node));
  }
  for (let j = 0; j < 45; j++) lawn.append(document.createElement("i"));
  let layout = "",
    focused = -1;
  function draw(g: Game, t: number, q: number, show: boolean) {
    const root = document.documentElement;
    if (show) {
      wanted = false;
      if (root.dataset["battle"]) delete root.dataset["battle"];
      if (!canvas.hidden) canvas.hidden = true;
      if (gl && !gl.hidden) gl.hidden = true;
      return;
    }
    if (!root.dataset["battle"]) root.dataset["battle"] = "yes";

    const w = innerWidth,
      h = innerHeight;
    const compact = w <= 0.73 * h;
    const top = topEdge || Math.max(46, 0.14 * h);
    const bottom = handEdge || h - (compact ? 0.32 : 0.23) * h;
    const room = Math.max(1, bottom - top);
    sx = Math.min(w / (compact ? 11.27 : 11.61), h / 6.32);
    sy = Math.min(h / 7.87, sx * 1.16, Math.max(1, (room - 8) / 5));
    center = compact
      ? (top + bottom) / 2 + Math.min(room * 0.04, Math.max(0, (room - 5 * sy) / 2 - 3))
      : Math.min(h * 0.481, bottom - 2.5 * sy - 4);
    const bounds = [w, h, top, bottom, g.config.biome].join("/");
    if (layout !== bounds) {
      layout = bounds;
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty("--row", sy + "px");
      rootStyle.setProperty("--board-top", center - 2.5 * sy + "px");
      rootStyle.setProperty("--board-bottom", center + 2.5 * sy + "px");
      rootStyle.setProperty("--controls-top", top + "px");
      rootStyle.setProperty("--base-left", `${w / 2 - 5.8 * sx}px`);
      rootStyle.setProperty("--base-top", `${center + 0.4 * sy}px`);
      rootStyle.setProperty("--base-width", `${1.34 * sx}px`);

      Object.assign(lawn.style, {
        width: 9 * sx + "px",
        height: sy * 5 + "px",
        top: center + "px",
        filter: [
          "none",
          "hue-rotate(65deg) brightness(.65) saturate(.78)",
          "hue-rotate(110deg) saturate(.43) brightness(1.27)",
        ][g.config.biome],
      });
    }
    const [hx, hy] = hover;
    const focus = hx >= 0 && hx < 9 && hy >= 0 && hy < 5 ? hy * 9 + hx : -1;
    if (focus !== focused) {
      lawn.children[focused]?.classList.remove("focus");
      lawn.children[focus]?.classList.add("focus");
      focused = focus;
    }
    wanted = q > 0;
    if (wanted) load();
    else if (renderer) drop();
    if (canvas.hidden) canvas.hidden = false;
    if (renderer && gl) {
      try {
        renderer.draw(g, t, q, sx, sy, center);
        if (gl.hidden) gl.hidden = false;
        if (canvas.style.opacity !== "0") canvas.style.opacity = "0";
        return;
      } catch {
        failed = true;
        drop();
      }
    }
    if (canvas.style.opacity !== "1") canvas.style.opacity = "1";
    const scale = Math.min(1, Math.sqrt(420000 / (w * h)));
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const X = (x: number) => w / 2 + (x - 4) * sx,
      Y = (y: number) => center + (y - 2) * sy,
      size = Math.min(sx, sy);
    function bar(x: number, y: number, n: number, color: string) {
      ctx.fillStyle = "#07151d";
      ctx.fillRect(x - size * 0.4, y, size * 0.8, 4);
      ctx.fillStyle = color;
      ctx.fillRect(x - size * 0.4, y, size * 0.8 * Math.max(0, Math.min(n, 1)), 3);
    }
    if (g.bossCast) {
      ctx.fillStyle = "#ff663d66";
      ctx.fillRect(X(-0.5), Y(g.bossCast.row) - sy / 2, sx * 9, sy);
    }
    if (g.pulse > g.t + 34) {
      ctx.fillStyle = "#ef9cff88";
      ctx.fillRect(X(-0.5), Y(g.pulseRow) - sy / 2, sx * 9, sy);
    }
    for (const p of g.p) {
      const x = X(p.x),
        y = Y(p.y);
      const hybrid = g.genetics.forms?.[p.i] ?? -1;
      const cy = y + Math.sin(t * 4 + p.x) * size * 0.045;
      if (hybrid >= 0) sprite("hybrids", hybrid, 3, 2, x, cy, size);
      else sprite("plants", flowerCell(p.i === 24 ? 4 : p.i), 6, 4, x, cy, size);
      bar(x, y + size * 0.42, p.h / p.m, "#aaff49");
    }
    for (const e of g.e) {
      const x = X(e.x),
        y = Y(e.y),
        boss = e.k >= 9 || e.k === 5;
      const armored = e.k === 6 || e.k === 7 || (e.k === 2 && e.armor);
      const tile = armored
        ? e.k === 6
          ? e.armor
            ? 0
            : 1
          : e.k === 2
            ? 2
            : e.shield <= 0
              ? 5
              : e.shield < e.shieldMax * 0.5
                ? 4
                : 3
        : e.k === 8
          ? 5
          : e.k % 6;
      const frozen = e.effects.freeze || e.effects.stun || e.root > g.t;
      ctx.globalAlpha = e.hit > t ? 0.62 : 1;
      sprite(
        boss ? "titans" : armored ? "guards" : "walkers",
        boss ? e.k % 3 : tile,
        3,
        boss ? 1 : 2,
        x - (e.strike > t ? size * 0.16 : 0),
        y - (frozen ? 0 : Math.abs(Math.sin(7 * t + x)) * size * 0.09),
        size * (boss ? 1.4 : 1.05),
        true,
      );
      ctx.globalAlpha = 1;
      bar(x, y + size * 0.42, e.h / e.m, frozen ? "#8beeff" : "#ff6545");
      if (e.shield > 0) bar(x, y + size * 0.42 - 4, e.shield / e.shieldMax, "#62e0fc");
    }
    for (const b of g.b) {
      ctx.fillStyle = colors[b.i] ?? "#ccff87";
      ctx.beginPath();
      ctx.ellipse(X(b.x), Y(b.y), size * 0.17, size * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (g.n < count(g)) {
      ctx.fillStyle = "#ffad55";
      ctx.fillText("◀", X(4) + 4.65 * sx, Y(lane(g.n)));
    }
  }
  return {
    draw,
    drop,
    failed: () => failed,
    observeBattle,
    pick,
    cell: (x: number, y: number) => [
      innerWidth / 2 + (x - 4) * sx,
      center + (y - 2) * sy,
      Math.min(sx, sy),
    ],
    highlight: (x: number, y: number) => (hover = pick(x, y)),
  };
}
