import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { button, deskURL, listDesk, readyDesk } from "./desk";

async function enter(page: Page, browser: string) {
  await page.setViewportSize(
    browser === "webkit"
      ? { width: 390, height: 470 }
      : { width: 1280, height: 844 },
  );
  await page.emulateMedia({
    colorScheme: browser === "webkit" ? "light" : "dark",
  });
  await page.goto(deskURL);
  await readyDesk(page);
}

test("candidate, comparison and full-screen name return focus by level", async ({
  page: p,
  context,
  browserName,
}, info) => {
  await enter(p, browserName);
  await listDesk(p, "ioc", "av");
  await context.setOffline(true);
  const input = p.getByRole("searchbox");
  await input.fill("小雨燕");
  const candidates = p.locator("[data-candidate]");
  await expect(candidates).toHaveCount(2);
  await candidates.first().focus();
  await p.keyboard.press("ArrowDown");
  await expect(candidates.last()).toBeFocused();
  await p.screenshot({ path: info.outputPath("candidate.png") });
  await p.keyboard.press("Enter");
  await expect(button(p, "返回候选")).toBeVisible();
  await expect(p.locator("#result")).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(candidates.last()).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(input).toBeFocused();
  await context.setOffline(false);
  await listDesk(p, "av", "ioc");
  await context.setOffline(true);
  await input.fill("Apus affinis");
  const card = p.locator("article");
  const details = card.getByText("查看候选原记录 · House Swift", {
    exact: true,
  });
  await details.click();
  const evidence = card
    .locator("details[open] summary")
    .filter({ hasText: /^出处$/ });
  await evidence.click();
  const link = card.getByRole("link", { name: /IOU · IOC 15.1/ });
  await expect(link).toBeVisible();
  await p.screenshot({ path: info.outputPath("comparison.png") });
  await link.focus();
  await p.keyboard.press("Escape");
  await expect(evidence).toBeFocused();
  await expect(link).toBeHidden();
  await p.keyboard.press("Escape");
  await expect(details).toBeFocused();
  await expect(evidence).toBeHidden();
  await expect(card.getByRole("button", { name: /复制|放大/ })).toHaveCount(0);
  await listDesk(p, "av", "same");
  await input.fill("Prigogine's Double-collared Sunbird");
  const source = card.getByText("来源信息", { exact: true });
  await source.click();
  await source.press("Escape");
  await expect(source).toBeFocused();
  const enlarge = card.getByRole("button", { name: "放大English" });
  await enlarge.click();
  const zoom = p.getByRole("dialog", { name: "大字交流" });
  await expect(zoom).toBeVisible();
  await expect(zoom.getByRole("heading")).toContainText("Prigogine");
  await p.screenshot({ path: info.outputPath("zoom.png") });
  const close = zoom.getByRole("button", { name: "关闭", exact: true });
  await expect(close).toBeFocused();
  const size = (await close.boundingBox())!;
  expect(size.height).toBeGreaterThanOrEqual(44);
  expect(
    await zoom.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await p.keyboard.press("ArrowRight");
  await expect(zoom.getByRole("heading")).not.toContainText("Prigogine");
  await p.keyboard.press("Escape");
  await expect(enlarge).toBeFocused();
  await expect(zoom).toBeHidden();
});

test("batch correction and backup preview cancel one level at a time", async ({
  page: p,
  context,
  browserName,
}, info) => {
  await enter(p, browserName);
  await context.setOffline(true);
  const launch = button(p, "批量");
  await launch.click();
  await p.getByLabel("批量原文").fill("小雨燕\nwrong\nマガモ");
  await button(p, "查询鸟单").click();
  const rows = p.locator("tbody tr");
  await expect(rows).toHaveCount(3);
  const options = rows.first().locator("summary").first();
  await options.press("Enter");
  const choice = rows
    .first()
    .getByRole("button", { name: /选此记录/ })
    .first();
  await expect(choice).toBeVisible();
  await choice.press("Escape");
  await expect(options).toBeFocused();
  await expect(choice).toBeHidden();
  const fix = p.getByLabel("校正 2");
  await fix.click();
  await expect(p.getByLabel("改查名称")).toBeFocused();
  await expect(p.getByLabel("改查名称")).toBeInViewport();
  await p.getByLabel("改查名称").fill("Common Kingfisher");
  await p.screenshot({ path: info.outputPath("batch-correction.png") });
  const batch = p.getByRole("dialog", { name: "批量查名" });
  const close = batch.getByRole("button", { name: "关闭", exact: true });
  await close.focus();
  await p.keyboard.press("Escape");
  await expect(batch).toBeVisible();
  await expect(fix).toBeFocused();
  await expect(p.getByLabel("改查名称")).toBeHidden();
  await expect(rows.nth(1)).toContainText("wrong");
  await p.keyboard.press("Escape");
  await expect(launch).toBeFocused();
  await launch.click();
  await expect(rows).toHaveCount(3);
  await fix.click();
  await p.getByLabel("改查名称").fill("Mallard");
  await close.click();
  await expect(launch).toBeFocused();
  await launch.click();
  await expect(p.getByLabel("改查名称")).toBeHidden();
  await expect(rows.nth(1)).toContainText("wrong");
  await close.click();

  const notebook = button(p, "收藏");
  await notebook.click();
  const book = p.getByRole("dialog", { name: "个人记录" });
  await expect(
    book.getByRole("button", { name: "收藏", exact: true }),
  ).toBeFocused();
  await button(p, "备份与恢复").click();
  const download = p.waitForEvent("download");
  await button(p, "导出 JSON").click();
  const contents = await readFile(await (await download).path());
  const file = book.getByLabel("选择备份");
  await file.setInputFiles({
    buffer: contents,
    name: "audit.json",
    mimeType: "application/json",
  });
  const preview = book.getByRole("heading", { name: /恢复预览/ });
  await expect(preview).toBeVisible();
  await expect(preview).toBeFocused();
  await expect(preview).toBeInViewport();
  await p.screenshot({ path: info.outputPath("backup-preview.png") });
  await book.getByLabel(/覆盖全部/).check();
  await p.keyboard.press("Escape");
  await expect(book).toBeVisible();
  await expect(file).toBeFocused();
  await expect(preview).toBeHidden();
  await expect(button(p, "确认覆盖")).toHaveCount(0);
  await p.keyboard.press("Escape");
  await expect(notebook).toBeFocused();
  await expect(book).toBeHidden();
});
