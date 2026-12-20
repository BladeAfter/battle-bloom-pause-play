// TON text comment, single ordinary cell, no index or CRC. Use only WebView APIs.
export function nativePayload(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id))
    throw Error("Referência inválida");
  const text = new TextEncoder().encode("MB:" + id);
  const size = text.length + 4;
  const bytes = Uint8Array.of(
    0xb5,
    0xee,
    0x9c,
    0x72,
    1,
    1,
    1,
    1,
    0,
    size + 2,
    0,
    0,
    size * 2,
    0,
    0,
    0,
    0,
    ...text,
  );
  return btoa(String.fromCharCode(...bytes));
}
