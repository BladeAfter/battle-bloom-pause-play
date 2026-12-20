// Called in the parent window. Seroval expects objects (including nested actions)
// with this realm's prototypes. Only plain game request data crosses this bridge.
export function frameRequest<T>(data: T): { data: T } {
  if (typeof structuredClone === "function") return { data: structuredClone(data) };
  // Older WebViews lack structuredClone. The wire schemas contain JSON values.
  return { data: data == null ? data : JSON.parse(JSON.stringify(data)) };
}
