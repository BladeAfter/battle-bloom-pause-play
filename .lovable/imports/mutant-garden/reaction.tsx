import React from "react";
import { incubationMs } from "./fusion.ts";

// Coordinates follow the square incubator art, including the two external pipes.
export function Reaction({
  start,
  a,
  b,
  upgrade,
}: {
  start: number;
  a: string;
  b: string;
  upgrade: boolean;
}) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const size = Math.min(800, Math.ceil(canvas.clientWidth * devicePixelRatio));
    canvas.width = canvas.height = size;
    ctx.scale(size / 400, size / 400);
    ctx.globalCompositeOperation = "lighter";
    const tones = [a, b, "#bcffff", "#ffe58c"];
    const lights = tones.map((color) => {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 64;
      const c = tile.getContext("2d")!,
        g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "white");
      g.addColorStop(0.12, color);
      g.addColorStop(0.38, color + "69");
      g.addColorStop(1, color + "00");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
      return tile;
    });
    function glow(k: number, x: number, y: number, r: number, alpha: number) {
      if (alpha <= 0) return;
      ctx!.globalAlpha = Math.min(alpha, 1);
      ctx!.drawImage(lights[k]!, x - r, y - r, 2 * r, 2 * r);
    }
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    let frame = 0,
      last = -100;
    function draw(now: number) {
      const t = (Date.now() - start) / incubationMs;
      if (t > 1.36) {
        ctx!.clearRect(0, 0, 400, 400);
        return;
      }
      frame = requestAnimationFrame(draw);
      if (now - last < 24) return;
      last = now;
      const c = ctx!;
      c.clearRect(0, 0, 400, 400);
      const mix = clamp((t - 0.18) * 6) * clamp((0.86 - t) * 9);
      const vent = clamp((t - 0.78) * 4);
      for (let j = 0; j < 2; j++) {
        const sign = j ? 1 : -1;
        // Pressure waves enter through the bottom valves and curl into the fluid.
        for (let n = 0; n < 42; n++) {
          const f = t * 4.1 - n * 0.009;
          if (f < 0 || f > 1.42) continue;
          const u = clamp((f - 0.52) / 0.9);
          const x = 200 + sign * (138 - 138 * u);
          const y = 338 - 105 * Math.min(f / 0.52, 1) - 56 * u + 40 * Math.sin(u * Math.PI);
          glow(j, x, y, 12 + n * 0.28, (1 - n / 42) * 0.42);
        }
        glow(j, 200 + sign * 138, 236, 44, (1 - vent) * (0.6 + 0.32 * Math.sin(36 * t)));
      }
      c.save();
      c.beginPath();
      if (typeof c.roundRect === "function") c.roundRect(81, 61, 238, 246, 32);
      else c.rect(81, 61, 238, 246);
      c.clip();
      // Interleaved helices with depth attenuation and molecular bonds.
      for (let n = 0; n < 82 && mix > 0; n++) {
        const u = n / 81,
          phi = u * 9.6 - t * 19;
        const y = 77 + u * 216;
        const w = (84 - 35 * clamp((t - 0.55) * 4)) * Math.sin(Math.PI * u) ** 0.55;
        const dx = Math.cos(phi) * w;
        if (n % 5 === 0) {
          c.globalAlpha = 0.43 * mix;
          c.strokeStyle = "#d2ffff";
          c.lineWidth = 1.25;
          c.beginPath();
          c.moveTo(200 - dx, y);
          c.lineTo(200 + dx, y);
          c.stroke();
        }
        for (let j = 0; j < 2; j++) {
          const sign = j ? 1 : -1,
            z = 1 + sign * Math.sin(phi) * 0.45;
          glow(j, 200 + dx * sign, y, (n % 5 === 0 ? 15 : 8) * z, mix * 0.72 * z);
        }
      }
      for (let n = 0; n < 56; n++) {
        const u = (n * 0.618 + t * (0.9 + (n % 5) * 0.3)) % 1;
        const x = 96 + ((n * 47) % 210) + 6 * Math.sin(19 * t + n);
        const y = 310 - u * 258;
        const alpha = Math.sin(Math.PI * u) * clamp(t * 6) * clamp((1.26 - t) * 4);
        glow(n % 2, x, y, 5 + (n % 8), alpha * 0.58);
        c.globalAlpha = alpha * 0.85;
        c.strokeStyle = "#dfffff";
        c.lineWidth = 0.95;
        c.beginPath();
        c.arc(x, y, 1 + (n % 4), 3.3, 5.1);
        c.stroke();
      }
      // Optical scan and a brief pressure flash behind the release.
      const scan = clamp((t - 0.55) * 3.6);
      if (scan > 0 && scan < 1) {
        const y = 70 + 226 * scan;
        c.globalAlpha = 0.85;
        c.fillStyle = "#dbffff";
        c.fillRect(80, y, 240, 1.6);
        for (let n = 0; n < 12; n++) glow(2, 90 + n * 20, y, 30, 0.24);
      }
      glow(upgrade ? 3 : 2, 200, 180, 235, Math.exp(-(((t - 0.974) * 22) ** 2)) * 2);
      c.restore();
      if (vent > 0) {
        for (let n = 0; n < 44; n++) {
          const side = n % 2 ? 1 : -1,
            u = clamp((vent - (n % 7) * 0.04) * 1.45);
          glow(
            2,
            200 + side * (105 + u * (50 + (n % 31))),
            305 - u * (25 + (n % 9) * 9),
            9 + u * 33,
            0.19 * Math.sin(Math.PI * u),
          );
        }
      }
      if (t >= 0.96) {
        const u = (t - 0.96) / 0.4;
        for (let n = 0; n < (upgrade ? 70 : 32); n++) {
          const angle = n * 2.4,
            d = (1 - (1 - u) ** 3) * (62 + (n % 42) * 2);
          glow(
            upgrade ? 3 : n % 2,
            200 + Math.cos(angle) * d,
            180 + Math.sin(angle) * d - 36 * u,
            5 + (n % 10),
            1 - u,
          );
        }
      }
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [start, a, b, upgrade]);
  return <canvas ref={ref} aria-hidden="true" className="reaction" />;
}
