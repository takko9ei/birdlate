import { test, expect, type Page } from "@playwright/test";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { button, closeDesk, deskURL, readyDesk, settingsDesk } from "./desk";
import { entryPath } from "./local-site";
const file = resolve(
  process.env.SITE_DIR ?? "apps/web/dist",
  "." + entryPath,
  "data/dual-7.birdlate",
);
const panel = (p: Page) => p.locator("[data-offline-status]");
const ready = async (p: Page, n: number) => {
  await expect(
    p.getByText("当前数据包 · dual-" + n, { exact: true }),
  ).toBeAttached({ timeout: 50000 });
  await readyDesk(p);
};
const openData = (p: Page) => settingsDesk(p, "数据与离线");
test("offline local import validates trust, quota, payload, snapshot and rollback", async ({
  page: p,
  context,
  browserName,
}, info) => {
  test.setTimeout(220000);
  const width = browserName === "chromium" ? 1280 : 390;
  await p.setViewportSize({ width, height: 900 });
  await p.addInitScript(() => {
    Object.defineProperty(navigator.storage, "persist", {
      value: async () => false,
    });
  });
  await p.goto(deskURL);
  await ready(p, 6);
  await p.getByRole("searchbox").fill("红尾水鸲");
  await p.getByRole("button", { name: "收藏此鸟", exact: true }).click();
  await expect(
    p.getByRole("button", { name: "收藏此鸟", exact: true, pressed: true }),
  ).toBeVisible();
  await context.setOffline(true);
  await openData(p);
  await p.getByText("版本、覆盖与诊断", { exact: true }).click();
  await expect(p.getByText(/持久化存储/)).toContainText("未获准");
  await button(p, "返回数据与离线").click();
  const choose = p.getByLabel("导入本地包");
  const install = p.getByText("确认导入", { exact: true });
  const buf = readFileSync(file);
  async function invalid(i: number, why: RegExp) {
    const headerEnd = 8 + buf.readUInt32BE(4);
    const bad = Buffer.from(i < headerEnd ? buf.subarray(0, headerEnd) : buf);
    bad[i] ^= 1;
    // Only the damaged payload needs a full-sized file. Keep its transport
    // the same as a file picker selection, without serializing 20 MB over CDP.
    const path = info.outputPath("invalid-" + i + ".birdlate");
    writeFileSync(path, bad);
    await choose.setInputFiles(path);
    await expect(p.getByText(why)).toBeVisible({ timeout: 15000 });
    if (i < headerEnd) unlinkSync(path);
    return path;
  }
  await invalid(0, /包格式不支持/);
  await invalid(35, /未批准或不兼容/);
  await expect(install).toHaveCount(0);
  await p.evaluate(
    () =>
      Object.defineProperty(navigator.storage, "estimate", {
        configurable: true,
        value: async () => ({ usage: 10, quota: 100 }),
      }) && true,
  );
  await choose.setInputFiles(file);
  await expect(install).toBeDisabled();
  await expect(p.getByText(/空间不足/)).toBeVisible();
  await p.evaluate(() => Reflect.deleteProperty(navigator.storage, "estimate"));
  const damaged = await invalid(buf.length - 1, /本地文件 · dual-6 → dual-7/);
  await install.click();
  await expect(p.getByText(/分块校验失败/)).toBeVisible({ timeout: 30000 });
  unlinkSync(damaged);
  await ready(p, 6);
  await choose.setInputFiles(file);
  await expect(p.getByText(/安装后待复核收藏/)).toContainText("1 条");
  await install.scrollIntoViewIfNeeded();
  await p.screenshot({ path: info.outputPath("import-" + width + ".png") });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
  await install.click();
  await ready(p, 7);
  await p.reload();
  await ready(p, 7);
  await button(p, "收藏").click();
  await expect(p.getByRole("dialog")).toContainText("待复核");
  await p.getByLabel("关闭个人记录").click();
  await openData(p);
  await p.getByText("恢复与回退", { exact: true }).click();
  await p.getByText(/回退到 dual-6/).click();
  await button(p, "确认回退").click();
  await ready(p, 6);
  await closeDesk(p);
  await button(p, "收藏").click();
  await expect(p.getByRole("dialog")).toContainText("保存时快照");
});
test("opt-in only, bounded same-origin discovery and explicit install", async ({
  page: p,
  context,
}) => {
  test.setTimeout(120000);
  const urls: string[] = [];
  context.on("request", (r) => urls.push(r.url()));
  await p.goto(deskURL);
  await ready(p, 6);
  const auto = p.getByLabel(/启动时自动检查/);
  await p.getByRole("searchbox").fill("红尾水鸲");
  await expect(p.locator("article h2[lang=ja]")).toHaveText("カワビタキ");
  expect(
    urls.filter(
      (u) =>
        u.includes("latest.json") ||
        u.endsWith(".birdlate") ||
        u.includes(encodeURIComponent("红尾水鸲")),
    ),
  ).toEqual([]);
  await openData(p);
  await expect(auto).not.toBeChecked();
  await auto.check();
  const confirm = p.getByText("确认下载安装", { exact: true });
  await expect(confirm).toBeVisible();
  expect(urls.some((u) => u.endsWith(".birdlate"))).toBe(false);
  await auto.uncheck();
  await p.reload();
  await ready(p, 6);
  await openData(p);
  await expect(auto).not.toBeChecked();
  expect(urls.filter((u) => u.endsWith("/latest.json"))).toHaveLength(1);
  await p.getByText("检查数据更新").click();
  await confirm.click();
  await ready(p, 7);
  expect(urls.filter((u) => u.endsWith(".birdlate"))).toHaveLength(1);
  expect(urls.every((u) => new URL(u).origin === new URL(p.url()).origin)).toBe(
    true,
  );
  await context.setOffline(true);
  await p.reload();
  await ready(p, 7);
  await p.getByRole("searchbox").fill("Mallard");
  await expect(p.locator("article h2[lang=la]")).toHaveText(
    "Anas platyrhynchos",
  );
});

test("evicted pack only: offline snapshot and recovery from file", async ({
  page: p,
  context,
}) => {
  test.setTimeout(120000);
  await p.goto(deskURL);
  await ready(p, 6);
  await p.getByRole("searchbox").fill("红尾水鸲");
  await p.getByRole("button", { name: "收藏此鸟", exact: true }).click();
  await expect(
    p.getByRole("button", { name: "收藏此鸟", exact: true, pressed: true }),
  ).toBeVisible();
  await context.setOffline(true);
  await p.goto(new URL("192.png", p.url()).href);
  await p.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase("BirdLate-pack-v4");
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      }),
  );
  await p.goto(deskURL);
  await expect(p.getByRole("button", { name: "联网重试" })).toBeVisible({
    timeout: 15000,
  });
  await expect(panel(p)).toContainText("离线未就绪");
  await button(p, "收藏").click();
  await expect(p.getByRole("dialog")).toContainText("待复核");
  await expect(p.getByText("按原输入重查")).toHaveCount(0);
  await p.getByLabel("关闭个人记录").click();
  await openData(p);
  await expect(
    p.getByRole("dialog", { name: "数据与离线" }).getByRole("alert"),
  ).toContainText("在数据与离线中导入本地包");
  await expect(p.getByText(/浏览器可能回收离线数据/)).toBeHidden();
  await p
    .getByLabel("导入本地包")
    .setInputFiles(resolve(file, "../dual-6.birdlate"));
  await p.getByText("确认导入").click();
  await ready(p, 6);
  await closeDesk(p);
  await button(p, "收藏").click();
  await p.getByText("按原输入重查").click();
  await expect(p.locator("article h2[lang=ja]")).toHaveText("カワビタキ");
});
