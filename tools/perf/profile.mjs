import { webkit } from "playwright";
import { readFileSync } from "node:fs";
const base = "http://localhost:4173";
const data = JSON.parse(readFileSync("tools/data/avilist.json")).species;
const names = data.filter((b) => b.en && b.la);
const cases = Array.from({ length: 1000 }, (_, i) => {
  const row = names[(i * 4079) % names.length];
  return [i % 2 ? row.la : row.en, row.la];
});
const browser = await webkit.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addInitScript(() => {
    const t = (window.t = {});
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        t.created = performance.now();
        this.addEventListener("message", ({ data }) => {
          if (data.ready) t.ready = performance.now();
          if (data.id) t.recv = performance.now();
        });
      }
      postMessage(d, ...args) {
        if (d.id) t.sent = performance.now();
        super.postMessage(d, ...args);
      }
    };
  });
  let page = await context.newPage();
  await page.goto(base);
  await page.getByText(/✓ 离线就绪/).waitFor({ timeout: 60000 });
  await context.setOffline(true);
  const starts = [],
    queries = [];
  for (let i = 0; i < 30; i++) {
    await page.close();
    page = await context.newPage();
    await page.goto(base);
    await page.getByText(/✓ 离线就绪/).waitFor();
    starts.push(
      await page.evaluate(() => [
        t.created,
        t.ready - t.created,
        t.ready,
        performance.now(),
      ]),
    );
  }
  for (let i = 0; i < 1000; i += 50) {
    queries.push(
      ...(await page.evaluate(
        async (list) => {
          const el = document.querySelector("input[type=search]");
          const rows = [];
          for (const [q, la] of list) {
            const start = performance.now();
            t.sent = t.recv = 0;
            Object.getOwnPropertyDescriptor(
              HTMLInputElement.prototype,
              "value",
            ).set.call(el, q);
            el.dispatchEvent(new Event("input", { bubbles: true }));
            let exact = false;
            do {
              await new Promise(requestAnimationFrame);
              if (performance.now() - start > 5000) throw Error(q);
              exact =
                document.querySelector("article h2[lang=la]")?.textContent ===
                la;
            } while (
              !t.recv ||
              (!exact && !document.querySelector("[data-candidate]"))
            );
            rows.push([
              t.sent - start,
              t.recv - t.sent,
              performance.now() - t.recv,
              performance.now() - start,
              +!exact,
            ]);
          }
          return rows;
        },
        cases.slice(i, i + 50),
      )),
    );
  }
  const stats = (rows) =>
    rows[0].map((_, i) =>
      [0.5, 0.95].map(
        (p) =>
          rows.map((r) => r[i]).sort((a, b) => a - b)[
            Math.ceil(rows.length * p) - 1
          ],
      ),
    );
  console.log(
    JSON.stringify({
      version: browser.version(),
      startup: stats(starts),
      query: stats(queries),
      candidates: queries.filter((q) => q[4]).length,
      starts,
      queries,
    }),
  );
} finally {
  await browser.close();
}
