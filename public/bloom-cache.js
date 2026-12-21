// Only public, versioned lightweight artwork. No HTML, account data or API calls.
const namePrefix = "mutabloom-lite-";
const version = namePrefix + "1";
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(namePrefix) && key !== version)
    .map(key => caches.delete(key)))));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.search ||
      !/^\/bloom\/lite\/[a-z0-9-]+\.webp$/.test(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version).catch(() => null);
    if (!cache) return fetch(request);
    const hit = await cache.match(request).catch(() => null);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.status === 200 && !response.redirected && response.headers.get("content-type")?.startsWith("image/webp"))
      await cache.put(request, response.clone()).catch(() => {});
    return response;
  })());
});
