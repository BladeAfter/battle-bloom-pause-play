export const manifestPath = "/tonconnect-manifest.json";
export function manifestUrl(origin: string, override?: string) {
  if (override?.trim()) {
    try {
      const url = new URL(override);
      if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch {
      /* fall back to the public same-origin manifest */
    }
  }
  return new URL(manifestPath, origin).href;
}
export function tonManifest(request: Request) {
  const { origin } = new URL(request.url);
  return Response.json(
    { url: origin, name: "Muta Bloom", iconUrl: origin + "/mutabloom-192.png" },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
