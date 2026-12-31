import { setCacheNameDetails } from "workbox-core";
import { precacheAndRoute, matchPrecache } from "workbox-precaching";
declare const self: ServiceWorkerGlobalScope;
const files = self.__WB_MANIFEST as { url: string }[];
// Keep the page, search worker and styles from the same Vite build together.
// Workbox activate must never prune a still-open tab's previous generation.
const entry = files.find((f) => /assets\/index-.*\.js$/.test(f.url));
if (!entry) throw Error("Missing app entry");
setCacheNameDetails({
  prefix: "birdlate-shell",
  suffix: new URL(entry.url, self.registration.scope).href,
});
precacheAndRoute(files);
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
// In-flight legacy pages can still request their hashed worker after claim.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== self.location.origin ||
    !u.href.startsWith(self.registration.scope) ||
    !/^assets\/[\w-]+\.(css|js)$/.test(
      u.href.slice(self.registration.scope.length),
    ) ||
    files.some(
      (f) => new URL(f.url, self.location.href).pathname === u.pathname,
    )
  )
    return;
  e.respondWith(
    (async () => {
      for (const name of await caches.keys()) {
        if (
          !name.startsWith("birdlate-shell-") &&
          name !== "workbox-precache-v2-" + self.registration.scope
        )
          continue;
        const hit = await caches.match(e.request, {
          cacheName: name,
          ignoreSearch: true,
        });
        if (hit) return hit;
      }
      return fetch(e.request);
    })(),
  );
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => {
  if (e.data?.claim) e.waitUntil(self.clients.claim());
  if (e.data?.asset)
    e.waitUntil(
      Promise.all(files.map((f) => matchPrecache(f.url)))
        .then((rows) =>
          e.ports[0].postMessage(
            rows.every(Boolean)
              ? files.some(
                  (f) =>
                    new URL(f.url, self.location.href).href === e.data.asset,
                )
                ? true
                : e.data.protocol === 2
                  ? "changed"
                  : false
              : false,
          ),
        )
        .catch(() => e.ports[0].postMessage(false)),
    );
});
