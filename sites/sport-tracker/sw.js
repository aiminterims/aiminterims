// Offline cache that still always prefers the network when it's available,
// so a new version shows up the moment the app is opened online — instead of
// serving a stale cached copy forever (that was the old bug).
const CACHE = "sport-tracker-v3";
const FILES = ["./", "./index.html", "./app.js", "./styles.css", "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    (async () => {
      try {
        const fresh = await fetch(event.request);
        const cache = await caches.open(CACHE);
        cache.put(event.request, fresh.clone());
        return fresh;
      } catch (err) {
        const cached = await caches.match(event.request);
        return cached || caches.match("./index.html");
      }
    })()
  );
});
