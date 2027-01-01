import {
  readyDesk,
  listDesk,
  settingsDesk,
  closeDesk,
  deskURL,
  button,
} from "./desk";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { entryPath } from "./local-site";
import meta from "../apps/web/meta.json" with { type: "json" };
const dataPath = (name: string) =>
  resolve(
    process.env.SITE_DIR ?? "apps/web/dist",
    "." + entryPath,
    "data",
    name,
  );
test("offline exact batch, resolution, undo and 1000 distinct names", async ({
  page,
  context,
  browserName,
}, info) => {
  const width = browserName === "chromium" ? 1280 : 390;
  await page.setViewportSize({ width, height: 900 });
  await page.goto(deskURL);
  await readyDesk(page, 60000);
  await listDesk(page, "ioc");
  await context.setOffline(true);
  if (process.env.BATCH_PORTABLE === "1") {
    await settingsDesk(page, "数据与离线");
    await page
      .getByLabel("导入本地包")
      .setInputFiles(dataPath("dual-7.birdlate"));
    await page.getByText("确认导入").click();
    await expect(
      page.getByText("当前数据包 · dual-7", { exact: true }),
    ).toBeVisible({ timeout: 40000 });
    await readyDesk(page);
    await closeDesk(page);
  }
  await page.getByText("批量", { exact: true }).click();
  const input = page.getByLabel("批量原文");
  const start = page.getByText("查询鸟单");
  const rows = page.locator("tbody tr");
  const values = [
    "红胁蓝尾鸲",
    "小雨燕",
    "",
    "かわびたき",
    "红胁蓝尾鸲",
    "=1+1",
  ];
  await input.fill(values.join("\n"));
  await start.click();
  await expect(rows).toHaveCount(6, { timeout: 10000 });
  await expect(rows.nth(1)).toContainText("待选择");
  await expect(rows.nth(2)).toContainText("空行");
  await expect(rows.nth(3)).toContainText("カワビタキ");
  await expect(rows.nth(5)).toContainText("无精确匹配");
  await page.screenshot({ path: info.outputPath("batch-" + width + ".png") });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
  await rows.nth(1).locator("summary").first().click();
  await rows
    .nth(1)
    .getByRole("button", { name: /选此记录/ })
    .first()
    .click();
  await expect(rows.nth(1)).toContainText("范围变化 · 待核");
  const undo = page.getByText("撤销", { exact: true });
  await undo.click();
  await expect(rows.nth(1)).toContainText("待选择");

  await page.getByLabel("校正 6").click();
  await page.getByLabel("改查名称").fill("ルリビタキ");
  await button(page, "应用").click();
  await expect(rows.nth(5)).toContainText("Tarsiger cyanurus");
  await undo.click();
  await page.getByText(/只看异常/).click();
  await expect(rows).toHaveCount(3);
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByText("复制全部 TSV").click();
    await expect(page.getByText("已复制全部 6 行")).toBeVisible();
    const copy = async () =>
      (await page.evaluate(() => navigator.clipboard.readText()))
        .split(/\r?\n/)
        .map((s) => s.split("\t"));
    const table = await copy();
    expect(table.map((r) => r[0])).toEqual([...values.slice(0, -1), "'=1+1"]);
    expect(table[1].slice(1, 5)).toEqual(["", "", "", ""]);
  }
  const names: string[] = meta.chunks
    .filter((c) => c.ioc && c.table === "birds")
    .flatMap((c) =>
      JSON.parse(readFileSync(dataPath(c.path), "utf8"))
        .slice(0, 100)
        .map((r: { la: string }) => r.la),
    );
  expect(new Set(names).size).toBe(1000);
  await button(page, "编辑原文").click();
  await input.fill(names.join("\n"));
  const t = Date.now();
  await start.click();
  await closeDesk(page);
  await page.getByRole("searchbox").fill("ルリビタキ");
  await button(page, "批量").click();
  const done = page.getByText(/1000 行 · 本地检索/);
  await expect(done).toBeVisible({ timeout: 20000 });
  console.log(
    browserName,
    await done.innerText(),
    "incl concurrent single and UI ms",
    Date.now() - t,
  );
  await closeDesk(page);
  await expect(page.locator("article h2[lang=la]")).toHaveText(
    "Tarsiger cyanurus",
  );
  await button(page, "批量").click();
  if (browserName === "chromium") {
    await page.getByText("复制全部 TSV").click();
    await expect(page.getByText("已复制全部 1000 行")).toBeVisible();
    const data = await page.evaluate(() => navigator.clipboard.readText());
    expect(data.split(/\r?\n/).map((s) => s.split("\t")[4])).toEqual(names);
  }
});
test("AviList shares cross-source evidence gates with single search", async ({
  page: p,
}) => {
  await p.goto(deskURL);
  await readyDesk(p, 60000);
  await p.getByText("批量", { exact: true }).click();
  await p
    .getByLabel("批量原文")
    .fill(
      "マガモ\n白鹭\nCommon Kingfisher\nアオサギ\nPlumbeous Redstart\nApus affinis\n小雨燕",
    );
  await p.getByText("查询鸟单").click();
  const rows = p.locator("tbody tr");
  for (const [i, str] of [
    "Mallard",
    "范围变化 · 待核",
    "普通翠鸟",
    "Ardea cinerea",
    "无精确匹配",
    "范围变化",
    "待选择",
  ].entries())
    await expect(rows.nth(i)).toContainText(str);
});
