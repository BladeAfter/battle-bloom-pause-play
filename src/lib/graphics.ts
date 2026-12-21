// Only device preferences are cached. Server-owned game data never lives here.
const key = "mutabloom.graphics.v1";
type Hardware = {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean; effectiveType?: string; downlink?: number };
};
export function needsLite(device: Hardware) {
  const net = device.connection;
  return (
    (device.deviceMemory ?? 8) <= 2 ||
    (device.hardwareConcurrency ?? 8) <= 4 ||
    !!net?.saveData ||
    ["slow-2g", "2g", "3g"].includes(net?.effectiveType ?? "") ||
    (net?.downlink ?? 10) < 1.5
  );
}
export function graphics(server = 1) {
  try {
    const pref = localStorage.getItem(key);
    if (pref !== null && /^[0-3]$/.test(pref)) return Number(pref);
  } catch {}
  return server === 1 && typeof navigator !== "undefined" && needsLite(navigator) ? 0 : server;
}
export function applyGraphics(q: number, remember = false) {
  document.documentElement.dataset["quality"] = String(q);
  if (remember)
    try {
      localStorage.setItem(key, String(q));
    } catch {}
  try {
    window.parent.document.documentElement.dataset["quality"] = String(q);
  } catch {}
}
export function lite() {
  return (
    typeof document !== "undefined" &&
    (document.documentElement.dataset["quality"] ?? String(graphics())) === "0"
  );
}
