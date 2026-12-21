import {lite,economyFPS} from "@/lib/graphics";
// Shared clock and adaptive backing store. A paused WebView never fast-forwards the scene.
export function animate(
  canvas: HTMLCanvasElement,
  reduced: boolean,
  paint: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    seconds: number,
    dt: number,
    sparse: boolean,
  ) => void,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let width = 0,
    height = 0,
    last = 0,
    elapsed = 0,
    frame = 0,
    slow = 0;
  const economy=lite();
  let sparse = economy || reduced || navigator.hardwareConcurrency <= 4;
  const resize = () => {
    const scale = Math.min(
      sparse ? 1 : 1.7,
      window.devicePixelRatio || 1,
      Math.sqrt(
        (economy ? 260000 : sparse ? 900000 : 2100000) / Math.max(1, canvas.clientWidth * canvas.clientHeight),
      ),
    );
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  };
  const watch = new ResizeObserver(resize);
  watch.observe(canvas);
  resize();
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (document.hidden || !width || !height) {
      last = 0;
      return;
    }
    const dt = last ? (now - last) / 1000 : 0;
    if (last && dt < (economy ? 1/economyFPS()-0.001 : sparse ? 0.031 : 0.014)) return;
    last = now;
    if (!sparse && dt > 0.027 && ++slow > 40) {
      sparse = true;
      resize();
    }
    elapsed += Math.min(0.1, dt);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    paint(ctx, width, height, elapsed, Math.min(0.1, dt), sparse);
    ctx.restore();
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
  };
}
export function glow(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  opacity: number,
) {
  c.save();
  c.globalAlpha = Math.max(0, Math.min(1, opacity));
  c.globalCompositeOperation = "lighter";
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
export function texture(file: string) {
  const img = new Image();
  img.src = "/bloom/" + (lite() && ["raid-duel","plants","hybrids","titans"].includes(file)?"lite/":"") + file + ".webp";
  return img;
}
function telegramApp() {
  return (
    window as Window & {
      Telegram?: {
        WebApp?: {
          isVersionAtLeast?: (v: string) => boolean;
          isFullscreen?: boolean;
          requestFullscreen?: () => void;
          exitFullscreen?: () => void;
        };
      };
    }
  ).Telegram?.WebApp;
}
export function supportsFullscreen() {
  const app = telegramApp();
  try {
    return !!app?.requestFullscreen && app.isVersionAtLeast?.("8.0") !== false;
  } catch {
    return false;
  }
}
export function fullscreen(toggle = false) {
  const app = telegramApp();
  try {
    if (toggle && app?.isFullscreen) {
      app.exitFullscreen?.();
      return;
    }
    if (app?.requestFullscreen && !app.isFullscreen && app.isVersionAtLeast?.("8.0") !== false) {
      app.requestFullscreen();
      return () => {
        try {
          if (app.isFullscreen) app.exitFullscreen?.();
        } catch {
          /* Host already left fullscreen. */
        }
      };
    }
  } catch {
    /* Remain inside the visible Mini App. */
  }
  return undefined;
}
