const CACHE_NAME = "applix-pwa-v6";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./super.html",
  "./manifest.json",
  "./manifest-super.json",
  "./icon.svg",
  "./icon-super-192.png",
  "./icon-super-512.png"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname.includes("supabase.co")) return;
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML navigations so updates appear immediately and super.html never falls back to index.html
  if (req.mode === "navigate" || url.pathname.endsWith(".html")) {
    const fallbackPage = url.pathname.toLowerCase().endsWith("/super.html") ? "./super.html" : "./index.html";
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match(fallbackPage)))
    );
    return;
  }

  // Stale-while-revalidate for static assets & manifests
  event.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => cached);
      return cached || netFetch;
    })
  );
});
