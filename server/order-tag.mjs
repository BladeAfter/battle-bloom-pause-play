// First 64 bits of SHA-256, big endian. Same identifier as previously issued orders.
export async function orderTag(id) {
  const bytes = new TextEncoder().encode("mutabloom-testnet:" + id);
  return new DataView(await crypto.subtle.digest("SHA-256", bytes)).getBigUint64(0, false);
}
