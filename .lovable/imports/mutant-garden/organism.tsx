import React from "react";
import { code, type Genome } from "./mutant.ts";
let loaded: Promise<HTMLImageElement[]> | undefined;
const cache = new Map<string, HTMLCanvasElement>();
export async function organism(g: Genome) {
  const key = code(g);
  const [parts, extras] = await (loaded ??= Promise.all(
    ["genes", "traits"].map(async (n) => {
      const img = new Image();
      img.src = "/bloom/" + n + ".webp";
      await img.decode();
      return img;
    }),
  ));
  const hit = cache.get(key);
  if (hit) return hit;
  const surface = document.createElement("canvas"),
    tile = document.createElement("canvas");
  surface.width = surface.height = tile.width = tile.height = 384;
  const c = surface.getContext("2d")!,
    t = tile.getContext("2d")!;
  const [head, eyes, jaw, body, leaf, root, extra] = g.parts as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  function draw(
    row: number,
    col: number,
    x: number,
    y: number,
    w: number,
    h: number,
    color?: string,
  ) {
    const special = row === 6;
    const [sx, sy, sw, sh] = special
      ? [(col % 3) * 418 + 9, Math.floor(col / 3) * 418 + 10, 400, 398]
      : [
          col * 209 + 4,
          [4, 268, 421, 620, 855, 1035][row]!,
          201,
          [238, 135, 196, 224, 162, 178][row]!,
        ];
    t.clearRect(0, 0, 384, 384);
    t.drawImage(special ? extras! : parts!, sx, sy, sw, sh, 0, 0, w, h);
    if (color) {
      t.globalCompositeOperation = "source-atop";
      t.globalAlpha = 0.38;
      t.fillStyle = color;
      t.fillRect(0, 0, w, h);
      t.globalCompositeOperation = "source-over";
      t.globalAlpha = 1;
    }
    // Feather the alpha boundary of each cell, keeping adjacent atlas pixels out.
    t.globalCompositeOperation = "destination-in";
    for (const axis of [0, 1]) {
      const m = t.createLinearGradient(0, 0, axis ? 0 : w, axis ? h : 0);
      m.addColorStop(0, "transparent");
      m.addColorStop(0.05, "black");
      m.addColorStop(0.95, "black");
      m.addColorStop(1, "transparent");
      t.fillStyle = m;
      t.fillRect(0, 0, w, h);
    }
    t.globalCompositeOperation = "source-over";
    c.drawImage(tile, x - w / 2, y - h / 2);
  }
  if (extra) {
    const [x, y, w, h] = (
      [
        [192, 212, 375, 256],
        [192, 100, 257, 164],
        [192, 198, 354, 260],
        [291, 249, 180, 238],
        [192, 180, 374, 270],
        [192, 192, 380, 377],
        [192, 144, 292, 276],
      ] as const
    )[extra - 1]!;
    draw(6, extra - 1, x, y, w, h);
  }
  draw(5, root, 192, 317, 256, 126, g.secondary);
  draw(4, leaf, 192, 244, 340, 164, g.secondary);
  draw(3, body, 192, 258, 115, 154, g.secondary);
  const cy = [125, 136, 133, 136, 128, 145][head]!;
  draw(0, head, 192, 128, 231, 249, g.primary);
  draw(2, jaw, 192, cy + 43, jaw === 3 ? 130 : 105, 79);
  if (eyes === 6) draw(6, 7, 192, cy - 10, 144, 100);
  else draw(1, eyes, 192, cy - 12, 144, 68);
  if (cache.size >= 36) cache.delete(cache.keys().next().value!);
  cache.set(key, surface);
  return surface;
}
export function Organism({ genes }: { genes: Genome }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    let active = true;
    void organism(genes).then((img) => {
      if (!active) return;
      const c = ref.current!.getContext("2d")!;
      c.clearRect(0, 0, 384, 384);
      c.drawImage(img, 0, 0);
    });
    return () => {
      active = false;
    };
  }, [code(genes)]);
  return (
    <canvas
      className="organism"
      aria-label={genes.name || "Prévia genética"}
      ref={ref}
      width={384}
      height={384}
    />
  );
}
