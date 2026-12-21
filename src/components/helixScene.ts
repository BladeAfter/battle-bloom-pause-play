import {lite as lowQuality} from "@/lib/graphics";
// The canvas is mapped to the portrait plate. Particle coordinates stay anchored
// to the two guardians and the pond even when the viewport crops the sides.
export function illuminate(canvas: HTMLCanvasElement, exiting: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const still = lowQuality() || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lite = still || navigator.hardwareConcurrency <= 4;
  const dots = Array.from({ length: lite ? 34 : 85 }, (_, i) => ({
    seed: Math.random(),
    drift: Math.random(),
    group: i % 4,
  }));
  const start = performance.now();
  let raf = 0,
    last = -100;
  const resize = () => {
    const h = Math.min(lite ? 850 : 1400, canvas.clientHeight * devicePixelRatio);
    canvas.width = Math.round((h * 9) / 16);
    canvas.height = h;
    ctx.setTransform(canvas.width / 540, 0, 0, h / 960, 0, 0);
  };
  const glow = (x: number, y: number, radius: number, color: string, strength: number) => {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, "transparent");
    ctx.globalAlpha = strength;
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };
  const paint = (now: number) => {
    const t = still ? 0 : (now - start) / 1000;
    const burst = exiting ? Math.min(1, t / 0.64) : 0;
    if (!still && burst < 1) raf = requestAnimationFrame(paint);
    if (now - last < (lite ? 50 : 32)) return;
    last = now;
    ctx.clearRect(0, 0, 540, 960);
    ctx.globalCompositeOperation = "lighter";
    const pulse = Math.sin(t * 2.6);
    glow(225, 511, 83, "#ff610d", 0.22 + 0.12 * pulse);
    glow(345, 515, 96, "#32cfff", 0.18 - 0.11 * pulse);
    glow(270, 715, 95, "#44ff9f", 0.24 + 0.06 * pulse);
    if (!lite) {
      ctx.save();
      ctx.translate(120, 445);
      ctx.rotate(-0.58);
      ctx.scale(0.5, 1);
      for (let i = 0; i < 14; i++) {
        const f = (i * 0.281 + t * 0.72) % 1;
        const x = 110 * Math.sin(i * 83) + 9 * Math.sin(t * 7 + i);
        glow(x, 36 - f * 106, 16 * (1 - f) + 5, "#ff6a06", 0.48 * Math.sin(f * Math.PI));
      }
      ctx.restore();
    }
    for (let i = 0; i < 6; i++) {
      const x = (i / 6 + t * 0.14) % 1;
      glow(55 + x * 430, 580 + 100 * (x - 0.5) ** 2, 17, "#85ff89", 0.24);
    }
    if (!lite) {
      ctx.save();
      ctx.scale(1, 0.21);
      for (let i = 0; i < 4; i++)
        glow(
          270 + 210 * Math.sin(t * 0.27 + i * 2),
          2930 + 130 * Math.sin(i + t * 0.5),
          185,
          "#95e6f4",
          0.1,
        );
      ctx.restore();
    }
    for (const { seed, drift, group } of dots) {
      const age = (seed + t * (0.12 + drift * 0.26)) % 1;
      const hot = group === 0,
        life = group === 1;
      const x =
        (hot ? 48 + drift * 137 : life ? 360 + drift * 132 : 540 * drift) +
        Math.sin(t * 1.8 + seed * 19) * 13;
      const y = hot || life ? 571 - age * 235 : 930 - 900 * age;
      glow(
        x,
        y,
        hot ? 5 : 3.4,
        hot ? "#ff7626" : life ? "#60fff4" : "#ffdf74",
        Math.sin(age * Math.PI),
      );
      if (hot) glow(x, y + 4, 9, "#ff4200", 0.28 * Math.sin(age * Math.PI));
    }
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.37 + i / 3) % 1;
      ctx.strokeStyle = "#62f9ee";
      ctx.globalAlpha = 0.45 * Math.sin(f * Math.PI);
      ctx.beginPath();
      ctx.ellipse(384, 558, 18 + f * 70, 6 + f * 19, -0.12, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Orthographic double helix, with depth-dependent light and separation
    // from the backbone during the final burst.
    for (let i = 0; i <= 76; i++) {
      const angle = i * 0.118 + t * 2.65;
      const x = 31 * Math.cos(angle),
        y = 616 + i * 1.43;
      if (i % 5 === 0) {
        ctx.globalAlpha = 0.7 * (1 - burst);
        ctx.strokeStyle = "#cdfdff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(270 - x, y);
        ctx.lineTo(270 + x, y);
        ctx.stroke();
      }
      for (const dir of [-1, 1]) {
        const z = Math.sin(angle) * dir;
        const px = 270 + x * dir + burst * 170 * Math.sin(i * 71 + dir);
        const py = y - burst * (45 + 130 * Math.cos(i * 31));
        const color = dir === 1 ? "#55ff98" : "#ab65ff";
        glow(px, py, 8 + z * 2, color, 0.32 * (1 - burst));
        ctx.globalAlpha = (0.8 + 0.2 * z) * (1 - burst);
        ctx.fillStyle = "#f6ffff";
        ctx.beginPath();
        ctx.arc(px, py, 1.6 + z * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  const observer = new ResizeObserver(() => {
    resize();
    if (still) paint(performance.now() + 100);
  });
  observer.observe(canvas);
  resize();
  paint(start);
  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
  };
}
