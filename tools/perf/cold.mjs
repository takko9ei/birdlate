// Only a throwaway profile in the OS temporary directory. Keep its IndexedDB
// and service worker between launches. Never reuse a personal browser profile.
import { webkit } from "playwright";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = await mkdtemp(join(tmpdir(), "birdlate-perf-"));
const samples = [];
try {
  for (let i = 0; i <= 30; i++) {
    const start = performance.now();
    const context = await webkit.launchPersistentContext(dir, {
      viewport: { width: 390, height: 844 },
      offline: i !== 0,
    });
    try {
      await context.addInitScript(() => {
        window.Worker = class extends Worker {
          constructor(...args) {
            super(...args);
            this.addEventListener("message", (e) => {
              if (e.data.ready) window.readyAt = performance.now();
            });
          }
        };
      });
      const page = context.pages()[0] ?? (await context.newPage());
      const launching = performance.now() - start;
      await page.goto("http://localhost:4173");
      await page
        .getByText(/✓ 离线就绪.*dual-2/)
        .waitFor({ timeout: i ? 10000 : 60000 });
      if (i) {
        const ready = await page.evaluate(() => window.readyAt);
        samples.push([launching, ready, performance.now() - start]);
      }
    } finally {
      await context.close();
    }
  }
  console.log(
    JSON.stringify({
      samples,
      p95: [0, 1, 2].map(
        (k) => samples.map((r) => r[k]).sort((a, b) => a - b)[28],
      ),
    }),
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}
