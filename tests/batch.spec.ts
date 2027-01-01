import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import meta from "../apps/web/meta.json" with { type: "json" };
test("offline exact batch, resolution, undo and 1000 distinct names", async ({
  page,
  context,
  browserName,
}) => {
  const width = browserName === "chromium" ? 1280 : 390;
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/");
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await page.getByLabel("查询名录").selectOption("ioc");
  await context.setOffline(true);
  if (process.env.BATCH_PORTABLE === "1") {
    await page.locator("footer summary").click();
    await page
      .getByLabel("导入本地包")
      .setInputFiles("apps/web/dist/data/dual-7.birdlate");
    await page.getByText("确认导入").click();
    await expect(page.locator("footer summary")).toContainText(
      /✓ 离线就绪.*dual-7/,
      { timeout: 40000 },
    );
    await page.locator("footer summary").click();
  }
  await page.getByText("批量查名", { exact: true }).click();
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
  await page.screenshot({ path: "docs/batch-" + width + ".png" });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
  await page.getByLabel("候选 2").selectOption({ index: 1 });
  await expect(rows.nth(1)).toContainText("范围变化 · 待核");
  const undo = page.getByText("撤销", { exact: true });
  await undo.click();
  await expect(rows.nth(1)).toContainText("待选择");
  await page.getByLabel("校正 6").click();
  await page.getByLabel("第 6 行改查").fill("ルリビタキ");
  await page.getByRole("button", { name: "应用", exact: true }).click();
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
      JSON.parse(readFileSync("apps/web/dist/data/" + c.path, "utf8"))
        .slice(0, 100)
        .map((r: { la: string }) => r.la),
    );
  expect(new Set(names).size).toBe(1000);
  await page.getByText("编辑原文", { exact: true }).click();
  await input.fill(names.join("\n"));
  const t = Date.now();
  await start.click();
  await page.getByRole("searchbox").fill("ルリビタキ");
  const done = page.getByText(/1000 行 · 本地检索/);
  await expect(done).toBeVisible({ timeout: 20000 });
  console.log(
    browserName,
    await done.innerText(),
    "incl concurrent single and UI ms",
    Date.now() - t,
  );
  await expect(page.locator("article h2[lang=la]")).toHaveText(
    "Tarsiger cyanurus",
  );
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
  await p.goto("/");
  await expect(p.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await p.getByText("批量查名", { exact: true }).click();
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
