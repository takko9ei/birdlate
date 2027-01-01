import { readyDesk } from "./desk";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("offline notebook: long names, zoom, keyboard replay and a stale restore", async ({
  page,
  context,
}, info) => {
  test.setTimeout(120000);
  const url = process.env.BIRDLATE_TEST_URL || "/";
  const long = "Prigogine's Double-collared Sunbird";
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog", { name: "个人记录" });
  const input = page.getByRole("searchbox");
  await page.goto(url);
  await readyDesk(page, 60000);
  await context.setOffline(true);
  await page.setViewportSize({ width: 360, height: 420 });
  await input.fill(long);
  await expect(input).toBeFocused();
  await btn("收藏此鸟").click();
  await expect(
    page.getByRole("button", { name: "收藏此鸟", exact: true, pressed: true }),
  ).toBeVisible();
  await btn("收藏").click();
  await expect(dialog.getByRole("heading", { name: long })).toBeVisible();
  await expect(dialog.locator('dd[lang="en"]')).toHaveCount(0);
  const summary = dialog.locator("summary").first();
  await summary.focus();
  await summary.press("Enter");
  await expect(dialog.getByText(/保存时快照/)).toBeVisible();
  await expect(dialog).toContainText("AviList v2026#");
  await summary.press("Space");
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const audit = async () =>
    expect(
      await page.evaluate(async () => {
        const result = await (window as any).axe.run(
          document.querySelector("dialog[open]"),
          {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
            },
          },
        );
        return result.violations.map((v: any) => [v.id, v.nodes[0].target]);
      }),
    ).toEqual([]);
  const layout = async () => {
    expect(
      await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    ).toBe(true);
    expect(
      await dialog
        .locator("button:visible,summary:visible,input[type=file]:visible")
        .evaluateAll((nodes) =>
          nodes.every((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.width >= 44 &&
              r.height >= 44 &&
              r.x >= 0 &&
              r.right <= innerWidth + 1
            );
          }),
        ),
    ).toBe(true);
  };
  await audit();
  for (const [width, height, scheme] of [
    [360, 420, "light"],
    [390, 844, "dark"],
    [1280, 844, "light"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: scheme });
    await layout();
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "200%"),
    );
    await layout();
    await page.screenshot({
      path: info.outputPath("text200-" + width + ".png"),
    });
    await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  }
  await page.setViewportSize({ width: 390, height: 420 });
  await btn("按原输入重查").press("Enter");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue(long);
  await expect(page.locator("article h2[lang=en]")).toHaveText(long);
  await input.press("Enter");
  await btn("记录").click();
  await dialog.getByText(/历史设置/).click();
  await expect(dialog.getByRole("heading", { name: long })).toBeVisible();
  await expect(page.getByLabel(/记录最近/)).toBeChecked();
  await page.getByLabel(/记录最近/).click();
  await expect(page.getByLabel(/记录最近/)).not.toBeChecked();
  await btn("备份与恢复").click();
  const pending = page.waitForEvent("download");
  await btn("导出 JSON").click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(/^BirdLate-\d{4}-.*\.json$/);
  const buffer = await readFile(await file.path());
  const load = () =>
    page.getByLabel("选择备份").setInputFiles({
      name: "备份.json",
      mimeType: "application/json",
      buffer,
    });
  await load();
  await expect(dialog).toContainText("合并后 · 收藏 1 · 历史 1");
  await page.getByLabel(/覆盖全部/).check();
  await expect(dialog).toContainText("本机独有的内容将丢失");
  await btn("取消预览").click();
  await expect(page.getByLabel("选择备份")).toBeFocused();
  await load();
  await expect(btn("合并恢复")).toBeVisible();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 360, height: 844 });
  await audit();
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await layout();
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  await page.screenshot({ path: info.outputPath("preview.png") });
  const other = await context.newPage();
  await other.goto(url);
  await readyDesk(other, 20000);
  await other.getByRole("searchbox").fill("Mallard");
  await other.getByText("收藏此鸟").click();
  await expect(
    other.getByRole("button", { name: "收藏此鸟", exact: true, pressed: true }),
  ).toBeVisible();
  await other.close();
  await btn("合并恢复").click();
  await expect(dialog).toContainText("本机记录已变化");
  await dialog.getByRole("button", { name: "收藏", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Mallard" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(btn("记录")).toBeFocused();
});
