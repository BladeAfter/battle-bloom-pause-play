import { animate, glow, texture } from "./scene";
import type { World } from "@/lib/exploration.functions";
export const places = [
  [0.19, 0.34, 0.42],
  [0.26, 0.126, 0.215],
  [0.78, 0.119, 0.196],
  [0.325, 0.502, 0.58],
  [0.807, 0.498, 0.59],
  [0.666, 0.303, 0.396],
  [0.71, 0.69, 0.78],
  [0.19, 0.72, 0.805],
] as const;
const streams = [
  [0.095, 0.181, 0.048],
  [0.23, 0.225, 0.04],
  [0.33, 0.218, 0.035],
  [0.479, 0.085, 0.056],
  [0.58, 0.414, 0.048],
  [0.396, 0.38, 0.02],
  [0.454, 0.643, 0.038],
  [0.39, 0.755, 0.022],
  [0.428, 0.86, 0.13],
  [0.48, 0.868, 0.074],
] as const;
const lights = [
  "#ce59ff",
  "#38eaff",
  "#ff3200",
  "#ffb741",
  "#ba61ff",
  "#ffd843",
  "#50dfff",
  "#ff842a",
];
// Waypoints follow the switchbacks between the colony, ruins and the lower waterfall.
const trails = [
  [
    [336, 257],
    [420, 255],
    [455, 292],
    [419, 340],
    [490, 358],
    [577, 351],
  ],
  [
    [292, 1100],
    [360, 1063],
    [379, 1028],
    [345, 991],
    [392, 953],
    [464, 945],
  ],
  [
    [556, 1263],
    [577, 1195],
    [630, 1168],
    [640, 1114],
    [688, 1091],
  ],
] as const;
export function atlasEffects(
  canvas: HTMLCanvasElement,
  world: World,
  marks: boolean[],
  reduced: boolean,
) {
  const boss = texture("titans"),
    sprites = texture("plants");
  return animate(canvas, reduced, (c, w, h, time, dt, low) => {
    const t = reduced ? 0 : time;
    c.scale(w / 1086, h / 1448);
    const hour = new Date().getHours();
    if (hour < 6 || hour >= 19) {
      c.fillStyle = "rgba(11,16,76,.24)";
      c.fillRect(0, 0, 1086, 1448);
    } else if (hour < 8 || hour > 16) {
      c.fillStyle = "#ff8a181a";
      c.fillRect(0, 0, 1086, 1448);
    }
    for (const [x, y, l] of streams) {
      for (let k = 0; k < 10; k++) {
        const a = (k * 0.73 + t * 1.7) % 1;
        c.fillStyle = "rgba(202,255,255," + Math.sin(a * Math.PI) * 0.46 + ")";
        c.fillRect(x * 1086 + ((k * 19) % 31) - 15, (y + l * a) * 1448, 2, Math.min(19, l * 320));
      }
      glow(c, x * 1086, (y + l) * 1448, 34, "#afffff", 0.28 + 0.09 * Math.sin(t * 4));
    }
    for (let j = 0; j < 24; j++) {
      const x = 439 + Math.sin(j * 21) * 27 + Math.sin(j * 0.7) * 16;
      c.fillStyle = "#b8ffff91";
      c.fillRect(x, 455 + j * 4 + Math.sin(t * 2 + j) * 4, 5 + Math.sin(t + j) * 4, 1.6);
    }
    for (const route of trails) {
      const phase = (t * 0.11) % 1;
      for (let j = 0; j < (low ? 2 : 8); j++) {
        const path = ((phase - j * 0.007 + 1) % 1) * (route.length - 1);
        const n = Math.floor(path),
          a = route[n]!,
          b = route[n + 1]!,
          f = path - n;
        const x = a[0] + (b[0] - a[0]) * f,
          y = a[1] + (b[1] - a[1]) * f;
        glow(c, x, y, 15 - j, "#ffe26b", (0.88 - j * 0.11) * Math.sin(Math.PI * phase));
      }
    }
    // New buds unfold inside the glass sanctuary.
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3;
      c.save();
      c.translate(352 + Math.cos(a) * 25, 733 + Math.sin(a) * 13);
      c.rotate(a + Math.PI * 0.5);
      c.fillStyle = "#ff9eddaa";
      c.beginPath();
      c.ellipse(0, -5, 4, 8 + Math.sin(t * 1.7) * 4, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    places.forEach(([u, v], i) => {
      const x = 1086 * u,
        y = 1448 * v,
        color = lights[i]!;
      const active = marks[i];
      const strength = active ? 0.62 : 0.21;
      if (i !== 2 || world.raid.hp > 0)
        glow(
          c,
          x,
          i === 1 ? 49 : y,
          active ? 93 : 64,
          color,
          strength * (1 + 0.35 * Math.sin(t * 2 + i)),
        );
      if (i === 1 || i === 6) {
        for (let j = 0; j < 22; j++) {
          const f = (t * 0.35 + j / 22) % 1;
          const px = x + Math.cos(f * 14 + t) * (i === 1 ? 46 - 20 * f : 30);
          c.fillStyle = "#a1faff";
          c.fillRect(px, y + 70 - 190 * f, 4, 4);
        }
      }
      if (active)
        for (let j = 0; j < 12; j++) {
          const f = (t * 0.32 + j * 0.29) % 1;
          c.fillStyle = color;
          c.fillRect(x + Math.sin(j * 6.8 + t) * 95, y + 63 - 160 * f, 5, 6);
        }
    });
    const raid = world.raid;
    if (raid.hp > 0 && boss.naturalWidth) {
      const side = boss.naturalWidth / 3;
      c.save();
      c.translate(852, 247);
      c.rotate(0.024 * Math.sin(t * 1.8));
      c.scale(1, 1 + 0.028 * Math.cos(t * 2));
      c.drawImage(boss, raid.index * side + 5, 0, side - 10, side, -106, -215, 212, 215);
      c.restore();
      glow(c, 840, 213, 100, ["#ff5700", "#a2ff00", "#fb273b"][raid.index]!, 0.22);
    }
    if (sprites.naturalWidth) {
      for (let i = 0; i < 2; i++) {
        const f = (t * 0.052 + i * 0.25) % 1;
        c.drawImage(
          sprites,
          (i + 1) * 320,
          0,
          320,
          320,
          242 + f * 117,
          550 + f * 20 + Math.sin(t * 9 + i) * 3,
          37,
          37,
        );
      }
    }
    // Streamers on the colosseum arch.
    for (const x of [788, 963]) {
      c.fillStyle = "#7625aa";
      c.beginPath();
      c.moveTo(x, 683);
      c.lineTo(x + 14, 684);
      c.quadraticCurveTo(x + 13, 703, x + 7 + Math.sin(4 * t) * 8, 718);
      c.closePath();
      c.fill();
    }
    for (let i = 0; i < (low ? 25 : 68); i++) {
      const x = (i * 239 + t * ((i % 4) + 5)) % 1120,
        y = (i * 79 + t * ((i % 3) + 12)) % 1460;
      c.save();
      c.translate(x, y);
      c.rotate(i + time * 0.3 * (reduced ? 0 : 1));
      c.fillStyle = i % 4 ? "#fffaa5be" : "#c7e74eb0";
      c.beginPath();
      c.ellipse(0, 0, i % 4 ? 2 : 7, i % 4 ? 2 : 3, 0, 0, 7);
      c.fill();
      c.restore();
    }
    for (let j = 0; j < 4; j++) {
      const x = (t * 35 + j * 56) % 1200,
        y = 51 + j * 16 + Math.sin(t + j) * 8;
      c.strokeStyle = "#102833";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - 11, y + Math.sin(t * 6 + j) * 7);
      c.lineTo(x, y);
      c.lineTo(x + 10, y + Math.sin(t * 6 + j) * 7);
      c.stroke();
    }
    for (let j = 0; j < 4; j++) {
      c.save();
      c.translate(((j * 365 + t * 13) % 1460) - 190, j * 392 + 310);
      c.scale(1, 0.28);
      glow(c, 0, 0, 234, "#bbfff7", 0.18);
      c.restore();
    }
  });
}
