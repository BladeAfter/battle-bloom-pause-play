export function ensureUUID() {
  // Older Android WebViews support secure random bytes before crypto.randomUUID.
  if (typeof window !== "undefined" && window.crypto && !window.crypto.randomUUID) {
    window.crypto.randomUUID = () => {
      const data = window.crypto.getRandomValues(new Uint8Array(16));
      data[6] = (data[6]! & 15) | 64;
      data[8] = (data[8]! & 63) | 128;
      const hex = Array.from(data, (b) => b.toString(16).padStart(2, "0")).join("");
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    };
  }
}
