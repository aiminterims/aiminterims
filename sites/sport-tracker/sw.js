// Offline cache that still always prefers the network when it's available,
// so a new version shows up the moment the app is opened online — instead of
// serving a stale cached copy forever (that was the old bug). Every fetch here
// uses {cache:"no-store"} to bypass the browser's own HTTP cache too, not just
// this Cache Storage — otherwise a precache or a "fresh" fetch could silently
// pick up an old disk-cached response and the page would never actually update.
const CACHE = "sport-tracker-v85";
const FILES = ["./", "./index.html","./i18n.js","./i18n-dict.js", "./anatomy.js","./body-front.jpg","./body-back.jpg", "./app.js", "./sets.js", "./plan.js", "./dash.js", "./voice.js", "./ex3dui.js","./fasting.js","./activity.js","./gps.js","./progress.js","./logwork.js","./food.js","./foods-db.js","./license.js","./profile.js","./nav.js","./ex3d.js", "./styles.css", "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/shortcut-96.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(FILES.map((url) => fetch(url, { cache: "no-store" }).then((res) => cache.put(url, res))))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE && k !== "sport-vendor-v1").map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // map tiles and other sites go straight to the network
  if (new URL(event.request.url).origin !== self.location.origin) return;
  // Large, versioned pose-model files: cache first (downloaded once, then offline).
  if (event.request.url.includes("/vendor/")) {
    event.respondWith(
      caches.open("sport-vendor-v1").then(async (c) => {
        const hit = await c.match(event.request);
        if (hit) return hit;
        const res = await fetch(event.request);
        if (res.ok) c.put(event.request, res.clone());
        return res;
      })
    );
    return;
  }
  event.respondWith(
    (async () => {
      try {
        const fresh = await fetch(event.request, { cache: "no-store" });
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
