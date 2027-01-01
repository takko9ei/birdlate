import { entryPath, site } from "./local-site";
import { test, expect, type Page } from "@playwright/test";
import { button, listDesk, readyDesk, settingsDesk } from "./desk";
const ready = readyDesk;
const summary = (p: Page) => p.locator("[data-offline-status]");
async function recovery(p: Page) {
  await settingsDesk(p, "数据与离线");
  await p.getByText("恢复与回退", { exact: true }).click();
}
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
  const { config, url, close } = await site();
  let unblock!: () => void;
  const blocked = new Promise<void>((resolve) => (unblock = resolve));
  let retrying = false;
  let retryStarted!: () => void;
  const retry = new Promise<void>((resolve) => (retryStarted = resolve));
  config.beforeRead = async (path) => {
    if (!/\/data\/av26-.*\.json$/.test(path)) return;
    if (retrying) retryStarted();
    await blocked;
  };
  const address = new URL(entryPath, url).href;
  try {
    await page.goto(address);
    await page
      .getByRole("button", { name: "取消", exact: true })
      .first()
      .click();
    await expect(page.getByRole("article").getByText(/已取消/)).toBeVisible();
    await expect(summary(page)).toContainText("未就绪");
    retrying = true;
    await page.getByRole("button", { name: "联网重试" }).click();
    await retry;
    await page.reload({ waitUntil: "domcontentloaded" });
    unblock();
    await ready(page);
    await context.setOffline(true);
    await page.reload();
    await ready(page);
    await page.getByRole("searchbox").fill("Mallard");
    await expect(page.locator("article h2[lang=la]")).toHaveText(
      "Anas platyrhynchos",
    );
  } finally {
    unblock();
    close();
  }
});
test("update interrupted, bad block, retry, offline rollback and automatic recovery", async ({
  page,
  context,
  browserName,
}, info) => {
  test.setTimeout(135000);
  const { config, url, close } = await site();
  try {
    await page.goto(new URL(entryPath, url).href);
    await ready(page);
    await listDesk(page, "ioc");
    await page.getByRole("searchbox").fill("红胁蓝尾鸲");
    const name = page.locator("article h2[lang=ja]");
    await expect(name).toHaveText("ルリビタキ");
    await recovery(page);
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
    await expect(page.getByRole("dialog").locator("progress")).toHaveAttribute(
      "value",
      /^[1-9]/,
      { timeout: 12000 },
    );
    await context.setOffline(true);
    await page.reload();
    await ready(page);
    expect((await read(page)).active.id).toBe(original);
    await expect(
      page.locator("header").getByRole("button", { name: "IOC 15.1" }),
    ).toBeVisible();
    await context.setOffline(false);
    config.mode = "normal";
    await recovery(page);
    await update.click();
    const undo = page.getByRole("button", { name: /回退到/ });
    await expect(undo).toBeVisible({ timeout: 40000 });
    const fresh = (await read(page)).active.id;
    expect(fresh).not.toBe(original);
    await context.setOffline(true);
    await undo.click();
    await expect(button(page, "取消回退")).toBeFocused();
    expect((await read(page)).active.id).toBe(fresh);
    await button(page, "取消回退").press("Enter");
    await expect(undo).toBeFocused();
    await page.evaluate(() => {
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (message, ...options) {
        if (message?.action === "rollback") {
          Worker.prototype.postMessage = send;
          message = { ...message, destination: "stale-generation" };
        }
        Reflect.apply(send, this, [message, ...options]);
      };
    });
    await undo.click();
    await button(page, "确认回退").click();
    await expect(page.getByRole("alert")).toContainText("上一副本已变化");
    expect((await read(page)).active.id).toBe(fresh);
    await undo.click();
    await button(page, "确认回退").click();
    await expect(page.getByText("已回退并完整校验")).toBeVisible({
      timeout: 20000,
    });
    expect((await read(page)).active.id).toBe(original);
    if (browserName === "chromium") {
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({
          path: info.outputPath("pack-" + width + ".png"),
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
    await page.goto(new URL(entryPath, url).href);
    await ready(page);
    const other = await context.newPage();
    await other.goto(new URL(entryPath, url).href);
    await ready(other);
    const gen = (await read(page)).active.id;
    config.mode = "delay";
    await recovery(page);
    await page.getByRole("button", { name: /重新下载/ }).click();
    await expect(page.getByRole("dialog").locator("progress")).toHaveAttribute(
      "value",
      /^[1-9]/,
      { timeout: 10000 },
    );
    await other.getByRole("searchbox").fill("Mallard");
    await expect(other.locator("h2[lang=la]")).toHaveText("Anas platyrhynchos");
    expect((await read(other)).active.id).toBe(gen);
    await recovery(other);
    await other.getByRole("button", { name: /重新下载/ }).click();
    await expect(other.getByText(/其他页面已切换/)).toBeVisible({
      timeout: 40000,
    });
    expect((await read(other)).previous?.id).toBe(gen);
    // In this isolated context, remove only a precached icon and force a fresh shell check.
    const deleted = await other.evaluate(async (base) => {
      for (const key of await caches.keys()) {
        const cache = await caches.open(key);
        for (const request of await cache.keys())
          if (new URL(request.url).pathname === base + "512.png")
            return cache.delete(request);
      }
      return false;
    }, entryPath);
    expect(deleted).toBe(true);
    await other.getByRole("button", { name: "完整校验", exact: true }).click();
    await expect(other.getByText("完整校验通过")).toBeVisible({
      timeout: 45000,
    });
    await expect(summary(other)).toContainText("离线未就绪");
  } finally {
    close();
  }
});
