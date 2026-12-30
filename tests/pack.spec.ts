import { site } from "./local-site";
import { test, expect, type Page } from "@playwright/test";
const ready = async (p: Page) =>
  expect(p.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 40000 });
const summary = (p: Page) => p.locator("footer summary");
const read = async (p: Page) =>
  p.evaluate(async () => {
    const req = indexedDB.open("BirdLate-pack-v4");
    return new Promise<{ active: { id: string }; previous?: { id: string } }>(
      (resolve, reject) => {
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const q = db.transaction("slots").objectStore("slots").get("active");
          q.onsuccess = () => {
            db.close();
            resolve(q.result);
          };
        };
      },
    );
  });
test("early refresh and cancel leave only a complete active generation", async ({
  page,
  context,
}) => {
  let block = true;
  await page.route("**/data/av26-*.json", async (route) => {
    if (block) await new Promise((r) => setTimeout(r, 500));
    await route.continue().catch(() => {});
  });
  await page.goto("/");
  await page.getByRole("button", { name: "取消", exact: true }).first().click();
  await expect(page.getByText(/已取消/)).toBeVisible();
  await expect(summary(page)).toContainText("未就绪");
  const started = page.waitForRequest("**/data/av26-*.json");
  await page.getByRole("button", { name: "联网重试" }).click();
  await started;
  block = false;
  await page.reload();
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await page.getByRole("searchbox").fill("Mallard");
  await expect(page.locator("article h2[lang=la]")).toHaveText(
    "Anas platyrhynchos",
  );
});
test("update interrupted, bad block, retry, offline rollback and automatic recovery", async ({
  page,
  context,
  browserName,
}) => {
  test.setTimeout(135000);
  const { config, url, close } = await site();
  try {
    await page.goto(url);
    await ready(page);
    await page.getByLabel("查询名录").selectOption("ioc");
    await page.getByRole("searchbox").fill("红胁蓝尾鸲");
    const name = page.locator("article h2[lang=ja]");
    await expect(name).toHaveText("ルリビタキ");
    await summary(page).click();
    const original = (await read(page)).active.id;
    const update = page.getByRole("button", { name: /重新下载/ });
    config.mode = "broken";
    await update.click();
    await expect(page.getByText(/当前包仍可查询/)).toBeVisible({
      timeout: 20000,
    });
    expect((await read(page)).active.id).toBe(original);
    await expect(name).toHaveText("ルリビタキ");
    expect(config.count).toBeGreaterThanOrEqual(7);
    config.mode = "delay";
    await update.click();
    await expect(page.locator("footer progress")).toHaveAttribute(
      "value",
      /^[1-9]/,
      { timeout: 12000 },
    );
    await context.setOffline(true);
    await page.reload();
    await ready(page);
    expect((await read(page)).active.id).toBe(original);
    await expect(page.getByLabel("查询名录")).toHaveValue("ioc");
    await context.setOffline(false);
    config.mode = "normal";
    await summary(page).click();
    await update.click();
    const undo = page.getByRole("button", { name: /回退到/ });
    await expect(undo).toBeVisible({ timeout: 40000 });
    const fresh = (await read(page)).active.id;
    expect(fresh).not.toBe(original);
    await context.setOffline(true);
    await undo.click();
    await expect(page.getByText("已回退并完整校验")).toBeVisible({
      timeout: 20000,
    });
    expect((await read(page)).active.id).toBe(original);
    if (browserName === "chromium") {
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({
          path: "docs/pack-" + width + ".png",
          fullPage: true,
        });
      }
    }
    await page.evaluate(async (id) => {
      const q = indexedDB.open("BirdLate-pack-v4");
      await new Promise<void>((resolve, reject) => {
        q.onsuccess = () => {
          const db = q.result,
            tx = db.transaction("blocks", "readwrite"),
            table = tx.objectStore("blocks");
          const key = table.getAllKeys(
            IDBKeyRange.bound(id + "/", id + "/\uffff"),
          );
          key.onsuccess = () => table.put(new ArrayBuffer(3), key.result[4]);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    }, original);
    await page.getByRole("button", { name: "完整校验", exact: true }).click();
    await expect(page.getByText(/已恢复上一个/)).toBeVisible({
      timeout: 20000,
    });
    expect((await read(page)).active.id).toBe(fresh);
    await page.reload();
    await ready(page);
    await page.getByRole("searchbox").fill("红胁蓝尾鸲");
    await expect(name).toHaveText("ルリビタキ");
  } finally {
    close();
  }
});

test("two tabs keep serving the pinned pack and missing shell blocks readiness", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const { config, url, close } = await site();
  try {
    await page.goto(url);
    await ready(page);
    const other = await context.newPage();
    await other.goto(url);
    await ready(other);
    const gen = (await read(page)).active.id;
    config.mode = "delay";
    await summary(page).click();
    await page.getByRole("button", { name: /重新下载/ }).click();
    await expect(page.locator("footer progress")).toHaveAttribute(
      "value",
      /^[1-9]/,
      { timeout: 10000 },
    );
    await other.getByRole("searchbox").fill("Mallard");
    await expect(other.locator("h2[lang=la]")).toHaveText("Anas platyrhynchos");
    expect((await read(other)).active.id).toBe(gen);
    await summary(other).click();
    await other.getByRole("button", { name: /重新下载/ }).click();
    await expect(other.getByText(/其他页面已切换/)).toBeVisible({
      timeout: 40000,
    });
    expect((await read(other)).previous?.id).toBe(gen);
    // In this isolated context, remove only a precached icon and force a fresh shell check.
    const deleted = await other.evaluate(async () => {
      for (const key of await caches.keys()) {
        const cache = await caches.open(key);
        for (const request of await cache.keys())
          if (new URL(request.url).pathname === "/512.png")
            return cache.delete(request);
      }
      return false;
    });
    expect(deleted).toBe(true);
    await other.getByRole("button", { name: "完整校验", exact: true }).click();
    await expect(other.getByText("完整校验通过")).toBeVisible({
      timeout: 15000,
    });
    await expect(summary(other)).toContainText("离线未就绪");
  } finally {
    close();
  }
});
