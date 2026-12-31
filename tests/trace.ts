import type { Page } from "@playwright/test";
export async function observe(p: Page) {
  p.on("console", (m) => {
    if (m.text().startsWith("shell:")) console.log(m.text());
  });
  p.on("requestfailed", (r) => {
    if (!r.url().includes("/data/"))
      console.log("failed resource", new URL(r.url()).pathname, r.failure());
  });
  await p.addInitScript(() => {
    const sw = navigator.serviceWorker;
    const log = (what: string) =>
      console.log(
        "shell:",
        Math.round(performance.now()),
        what,
        sw.controller?.state ?? "uncontrolled",
      );
    sw.addEventListener("controllerchange", () => log("controllerchange"));
    sw.ready.then((r) => log("ready " + r.active?.state));
    addEventListener("pageshow", () => log("pageshow"));
    let last = "";
    new MutationObserver(() => {
      const s = document.querySelector("footer summary")?.textContent;
      if (s && last !== s) {
        last = s;
        log(s);
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
}
export async function diagnose(p: Page) {
  console.log(
    "snapshot",
    await p.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      return {
        controller: navigator.serviceWorker.controller?.state,
        installing: r?.installing?.state,
        active: r?.active?.state,
        waiting: r?.waiting?.state,
        caches: await Promise.all(
          (await caches.keys()).map(async (k) => [
            k,
            (await (await caches.open(k)).keys()).length,
          ]),
        ),
        state: document
          .querySelector("[data-shell]")
          ?.getAttribute("data-shell"),
        panel: document.querySelector("footer summary")?.textContent,
        status: document.querySelector("footer [role=status]")?.textContent,
      };
    }),
  );
}
