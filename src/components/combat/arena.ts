import { animate, texture, glow } from "../world/scene";
import { cast, clamp, cloud, crystal, flash, leaf, numberAt, palette, vine } from "./effects";
import { encounters, type Fighter, type Battle } from "../../lib/combat";
import { flowerCell } from "../../../.lovable/imports/mutant-garden/botanical";

type C = CanvasRenderingContext2D;
export type Scene = {
  boss: number;
  phase: number;
  stage: "prepare" | "intro" | "fight" | "results";
  battle: Battle | null;
  speed: number;
  reduced: boolean;
  playing: boolean;
};
const { sin, cos, PI } = Math;
const pulse = (time: number, start: number, duration: number) =>
  sin(PI * clamp((time - start) / duration));
const shadow = (c: C, x: number, y: number, w: number) => {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.23);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, w);
  g.addColorStop(0, "#030408ef");
  g.addColorStop(1, "#001a0b00");
  c.fillStyle = g;
  c.fillRect(-w, -w, w * 2, w * 2);
  c.restore();
};
// The shoulder pivots differ between the boiler, lab and tree mutants.
const shoulders = [0.702, 0.749, 0.765];
function titan(
  c: C,
  img: HTMLImageElement,
  index: number,
  x: number,
  y: number,
  size: number,
  t: number,
  lift: number,
  hit: number,
  phase: number,
  dead: number,
) {
  if (!img.naturalWidth) return;
  const side = img.naturalWidth / 3;
  c.save();
  c.translate(x - size * 0.5, y);
  c.scale(size / 250, size / 250);
  c.translate(125, 0);
  c.rotate(lift * 0.085 - hit * 0.045 + dead * 0.63);
  c.scale(1, 1 + 0.015 * sin(t * 2) + lift * 0.035);
  c.translate(-125, -250 + dead * 86);
  c.globalAlpha = 1 - dead;
  const draw = () => c.drawImage(img, index * side + 2, 1, side - 4, side - 2, 0, 0, 250, 250);
  const arm = new Path2D("M 159 99 Q 193 60 248 96 L 253 211 L 171 204 Q 145 175 159 99Z");
  const fist = new Path2D("M -3 74 L 87 100 L 88 147 L 44 185 L -3 185Z");
  const body = new Path2D();
  body.rect(0, 0, 250, 250);
  body.addPath(arm);
  body.addPath(fist);
  c.save();
  c.clip(body, "evenodd");
  draw();
  c.restore();
  for (const right of [true, false]) {
    const ax = right ? shoulders[index]! * 250 : 75,
      ay = right ? 99 : 114;
    c.save();
    c.translate(ax, ay);
    c.rotate((right ? -1 : 1) * (0.04 * sin(2 * t + (right ? 0 : 1)) + 0.99 * lift));
    c.translate(-ax, -ay);
    c.clip(right ? arm : fist);
    draw();
    c.restore();
  }
  const ex = [73, 67, 67][index]!,
    ey = [76, 79, 73][index]!;
  glow(c, ex, ey, 9 + sin(t * 4) * 3, "#ff8724", 1);
  if (phase > 1) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = phase === 3 ? "#ff3f36" : "#ff942a";
    c.shadowColor = c.strokeStyle;
    c.shadowBlur = 7;
    c.lineWidth = 1.8;
    for (let j = 0; j < phase; j++) {
      c.beginPath();
      c.moveTo(123, 108);
      for (let k = 1; k < 7; k++) c.lineTo(123 + cos(j * 2) * k * 7 + sin(k * 14) * 5, 108 + k * 7);
      c.stroke();
    }
    c.restore();
  }
  if (hit) glow(c, 122, 115, 124, "#ffab75", hit * 0.75);
  c.restore();
}
function plant(
  c: C,
  atlas: HTMLImageElement,
  hybrids: HTMLImageElement,
  f: Fighter,
  x: number,
  y: number,
  d: number,
  t: number,
  charge: number,
  hit: number,
  death: number,
  victory: number,
) {
  const hybrid = f.form != null && f.form >= 0;
  const img = hybrid ? hybrids : atlas;
  if (!img.naturalWidth) return;
  const cell = hybrid ? f.form! : flowerCell(f.s),
    cols = hybrid ? 3 : 6;
  const sw = img.naturalWidth / cols,
    sh = img.naturalHeight / (hybrid ? 2 : 4);
  const sx = (cell % cols) * sw,
    sy = Math.floor(cell / cols) * sh;
  c.save();
  c.translate(x, y - d * 0.17 * victory);
  c.rotate(death * 1.16 - hit * 0.2 + charge * 0.13);
  c.scale(x > 180 ? -1 : 1, 1);
  c.globalAlpha = 1 - death * 0.8;
  if (f.s >= 22 && !hybrid)
    c.filter = f.s === 22 ? "hue-rotate(104deg) saturate(1.4)" : "hue-rotate(66deg) saturate(1.7)";
  const split = hybrid ? 0.79 : 0.72;
  c.drawImage(
    img,
    sx,
    sy + split * sh,
    sw,
    sh * (1 - split),
    -d / 2,
    -d * (1 - split),
    d,
    d * (1 - split),
  );
  c.translate(0, -d * (1 - split));
  c.rotate(0.047 * sin(t * (2 + (f.s % 4) * 0.3) + f.s) - 0.15 * charge);
  c.scale(1 + 0.07 * charge, 1 + 0.026 * cos(t * 2.6 + f.s) - 0.12 * charge);
  c.drawImage(img, sx, sy, sw, sh * split, -d / 2, -d * split, d, d * split + 1.5);
  c.restore();
}
export function renderBattle(canvas: HTMLCanvasElement, get: () => Scene) {
  const bg = texture("raid-duel"),
    boss = texture("titans"),
    plants = texture("plants"),
    forms = texture("hybrids");
  let last = "",
    clock = 0;
  return animate(canvas, get().reduced, (c, width, height, t, delta, sparse) => {
    const s = get(),
      b = s.battle,
      low = sparse || s.reduced;
    const prep = s.stage === "prepare",
      intro = s.stage === "intro",
      end = s.stage === "results";
    const key = s.stage + ":" + b?.id + ":" + b?.round + ":" + s.playing;
    if (key !== last) {
      clock = 0;
      last = key;
    }
    clock += delta * (s.stage === "fight" ? s.speed : 1);
    const at = s.playing ? clock : 10;
    const time = low ? 0 : t,
      entry = intro ? clamp(clock / 4) : 1;
    const cfg = encounters[s.boss]!,
      tint = cfg.tint;
    const impact = pulse(at, 1.48, 0.33),
      smash = pulse(at, 1.14, 0.36),
      hurt = pulse(at, 0.49, 0.44);
    const power = b?.fighters.findIndex((f) => f.special) ?? -1;
    const shake = low ? 0 : impact * 4 + (intro ? pulse(entry, 0.4, 0.18) * 4 : 0);
    const zoom = low
      ? 1
      : 1 + 0.21 * (1 - entry) + 0.08 * pulse(at, 0, 1.08) + (b?.kill ? 0.1 : 0) * hurt;
    const scale = Math.min(width / 360, height / 560),
      W = width / scale,
      H = height / scale;
    c.scale(scale, scale);
    c.translate(W / 2 + shake * sin(90 * clock), H / 2 + shake * cos(clock * 66));
    c.scale(zoom, zoom);
    c.translate(
      -W / 2 - (power >= 0 && !low ? ((power % 3) - 1) * 7 * pulse(at, 0, 1) : 0),
      -H / 2,
    );
    if (bg.naturalWidth) {
      const k = Math.max(W / bg.naturalWidth, H / bg.naturalHeight) * 1.045,
        bw = bg.naturalWidth * k,
        bh = bg.naturalHeight * k;
      c.drawImage(bg, (W - bw) / 2 + sin(time * 0.32) * 3, (H - bh) * 0.53, bw, bh);
    }
    const x = W * 0.52,
      y = H * (prep ? 0.591 : 0.525),
      size = Math.min(W * (prep ? 0.88 : 0.73), H * (prep ? 0.421 : 0.36));
    glow(c, x, y - size * 0.62, size * 0.93, tint, 0.18 + 0.06 * sin(time * 1.8));
    for (let j = 0; j < 5; j++) {
      const px = W / 2 + (j % 2 ? 1 : -1) * (135 + j * 10),
        py = y - j * 6;
      crystal(
        c,
        px,
        py,
        (j % 2 ? 1 : -1) * 0.32,
        38 + j * 8,
        s.phase === 3 ? "#fa497a" : "#39eabe",
      );
      glow(c, px, py - 24, 31, tint, 0.27);
    }
    for (let j = 0; j < 6; j++) {
      const side = j % 2 ? 1 : -1;
      vine(
        c,
        x + side * (size * 0.32 + j * 8),
        y,
        (50 + j * 15) * clamp(entry * 5 - 0.3),
        side,
        time * 0.67 + j * 0.4,
        s.phase > 1,
      );
    }
    shadow(c, x, y, size * 0.72);
    const fade = b?.kill ? clamp((at - 0.88) * 1.45) : 0;
    if (entry > 0.15)
      titan(
        c,
        boss,
        s.boss,
        x,
        y + (1 - clamp((entry - 0.15) * 4)) * size,
        size,
        time,
        smash + (intro ? pulse(entry, 0.31, 0.29) : 0),
        hurt,
        s.phase,
        fade,
      );
    if (!prep && b) {
      const count = b.fighters.length;
      if (!low && b.flame)
        for (let j = 0; j < 7; j++)
          leaf(
            c,
            x + cos(j * 29) * 60,
            y - 20,
            -1.6 + 0.36 * sin(9 * time + j),
            20 + 11 * sin(8 * time + j),
            "#ff7322cc",
          );
      if (!low && b.frost)
        for (let j = 0; j < 7; j++)
          crystal(
            c,
            x + cos(j * 18) * 66,
            y + 4,
            (j - 3) * 0.17,
            26 + 6 * sin(j) + b.frost * 8,
            "#78edffbd",
          );
      if (!low && b.venom) cloud(c, x, y - 67, 66, "#9dfe27", time, 11);
      const q = clamp((at - 1.16) / 0.82);
      if (!low && s.playing && b.fighters.some((f) => f.hurt) && q > 0 && q < 1 && !b.kill) {
        c.save();
        c.globalAlpha = sin(q * PI);
        if (b.attack === 0) {
          c.strokeStyle = "#ffcb7d";
          c.lineWidth = 5 * (1 - q);
          c.beginPath();
          c.ellipse(x, y, 310 * q, 160 * q, 0, 0, 7);
          c.stroke();
          flash(c, x, y, 90, "#ff9325", q);
        } else if (b.attack === 2) cloud(c, x, y + q * 130, 160, "#b5ff4d", time, 25);
        c.restore();
      }
      b.fighters.forEach((f, i) => {
        const n = count > 3 ? (i < 3 ? 3 : count - 3) : count;
        const pos = i % 3;
        const px = W / 2 + (pos - (n - 1) * 0.5) * (n === 3 ? 91 : 115);
        const py =
          H * ((count > 3 ? (i < 3 ? 0.624 : 0.747) : 0.702) + 0.018 * cos(i * 3)) +
          (1 - clamp((entry - 0.53 - i * 0.026) * 4.5)) * H * 0.59;
        const d = count > 3 ? 70 : n === 3 ? 81 : 99;
        const start = at - i * 0.047,
          charge = pulse(start, 0, 0.33),
          jump = pulse(start, 0.19, 0.42);
        const dead = f.hp ? 0 : f.hurt ? clamp((at - 1.5) * 2.2) : 1;
        const tx = x + ((i % 3) - 1) * 24,
          ty = y - size * 0.47;
        shadow(c, px, py, d * 0.68);
        if (f.special && start < 1)
          glow(c, px, py - 41, d * 0.77, palette[f.s]!, pulse(start, 0, 0.84) * 0.95);
        c.save();
        c.translate(W / 2 - 180, 0);
        plant(
          c,
          plants,
          forms,
          f,
          px - W / 2 + 180,
          py - jump * 14,
          d,
          time,
          charge,
          f.hurt ? impact : 0,
          dead,
          end && b.kill ? Math.abs(sin(time * 4)) : 0,
        );
        c.restore();
        if (!low && f.toxin && f.hp) cloud(c, px, py - 22, 37, "#98ff3a", time, 8);
        if (!low && b.attack === 1 && q > 0 && q < 1 && f.hurt)
          vine(c, px, py, 90 * sin(q * PI), i % 2 ? -1 : 1, time, true);
        if (!low && f.hit > 0) cast(c, f.s, px, py - d * 0.76, tx, ty, start, !!f.special, time);
        if (f.hit)
          numberAt(
            c,
            (f.critical ? "✦ " : "") + "−" + f.hit,
            tx,
            ty - 25 * (i % 3) - 14,
            (start - 0.52 - i * 0.045) / 0.75,
            f.critical ? "#ffdc43" : palette[f.s]!,
            f.critical ? 26 : 19,
          );
        if (f.dot)
          numberAt(c, "−" + f.dot, tx, ty - 18 * (i % 3), (start - 1.18) / 0.75, palette[f.s]!, 16);
        if (f.hurt) numberAt(c, "−" + f.hurt, px, py - d * 0.65, (at - 1.45) / 0.69, "#ff9380", 17);
        if (f.heal) numberAt(c, "+" + f.heal, px, py - d * 0.5, (at - 0.89) / 0.57, "#93ff7d", 18);
      });
    }
    if (low) return;
    // Deterministic paths reuse particles without allocating per-frame object lists.
    for (let j = 0; j < (sparse ? 24 : 55); j++) {
      const px = ((j * 59 + time * 4) % W) + 12 * sin(time + j * 2),
        py = (j * 41 + H - ((time * (6 + (j % 14))) % H)) % H;
      if (j % 5 === 0) leaf(c, px, py, time + j, 10, "#dcf3829c");
      else {
        c.fillStyle = j % 2 ? tint : "#ffef9d";
        c.fillRect(px, py, 1.9, 1.9);
      }
    }
    for (let j = 0; j < 12; j++) {
      const side = j % 2,
        dx = side ? W : 0;
      leaf(
        c,
        dx,
        H * (0.81 + j * 0.016),
        side ? 3.92 + 0.03 * j + sin(time + j) * 0.08 : -0.68 - 0.04 * j + sin(time + j) * 0.1,
        78 + j * 5,
        j % 3 ? "#04352c" : "#126047",
      );
    }
    if (!sparse)
      for (let j = 0; j < 3; j++) {
        c.save();
        c.translate(((time * 14 + j * 158) % (W + 205)) - 98, y + 10);
        c.scale(1, 0.24);
        glow(c, 0, 0, 123, "#b7ffbf", 0.18);
        c.restore();
      }
  });
}
