const CACHE = "travel-plan-moc-chau-demo-v3";
const SHELL = ["./", "./index.html", "./manifest.json", "./icons/icon-192.svg", "./icons/icon-512.svg", "./icons/apple-touch-icon.svg"];
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(async (url) => {
      try { const response = await fetch(url, { cache: "reload" }); if (response.ok) await cache.put(url, response.clone()); } catch { /* keep install resilient */ }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("travel-plan-moc-chau-demo-") && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request).catch(() => new Response(JSON.stringify({ error: "Đang ngoại tuyến. Dữ liệu trực tuyến chưa thể cập nhật." }), { status: 503, headers: { "Content-Type": "application/json; charset=utf-8" } })));
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try { const response = await fetch(request); if (response.ok) await cache.put(request, response.clone()); return response; }
    catch {
      const cached = await cache.match(request) || await cache.match("./") || await cache.match("./index.html");
      return cached || new Response("Bạn đang ngoại tuyến. Hãy kết nối lại để tải Travel Plan.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
  })());
});