import { precacheAndRoute, matchPrecache } from "workbox-precaching";
declare const self: ServiceWorkerGlobalScope;
const files = self.__WB_MANIFEST as { url: string }[];
precacheAndRoute(files);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => {
  if (e.data?.claim) e.waitUntil(self.clients.claim());
  if (e.data?.asset)
    e.waitUntil(
      Promise.all(files.map((f) => matchPrecache(f.url))).then((rows) =>
        e.ports[0].postMessage(
          rows.every(Boolean) &&
            files.some(
              (f) => new URL(f.url, self.location.href).href === e.data.asset,
            ),
        ),
      ),
    );
});
