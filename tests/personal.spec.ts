import { readyDesk, listDesk, deskURL } from "./desk";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
for (const width of [390, 1280])
  test("offline records and JSON " + width, async ({ context, page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(deskURL);
    await readyDesk(page, 60000);
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await listDesk(page, "ioc");
    await page.getByRole("searchbox").fill("红胁蓝尾鸲");
    await button("收藏此鸟").click({ timeout: 8000 });
    await expect(
      page.getByRole("button", {
        name: "收藏此鸟",
        exact: true,
        pressed: true,
      }),
    ).toBeVisible();
    await page.waitForTimeout(700);
    await context.setOffline(true);
    await page.reload();
    await readyDesk(page, 15000);
    await button("收藏").click();
    const book = page.getByRole("dialog");
    await expect(book).toContainText("ルリビタキ");
    await expect(book).toContainText("保存时快照");
    if (info.project.name === "chromium")
      await page.screenshot({
        path: info.outputPath("personal-" + width + ".png"),
      });
    await button("历史").click();
    await book.getByText(/历史设置/).click();
    await expect(book).toContainText("红胁蓝尾鸲");
    await page.getByLabel(/记录最近/).click();
    await expect(page.getByLabel(/记录最近/)).not.toBeChecked();
    await button("备份与恢复").click();
    const pending = page.waitForEvent("download", { timeout: 8000 });
    await button("导出 JSON").click();
    const buf = await readFile(await (await pending).path());
    const data = JSON.parse(buf.toString());
    expect(data.library.record).toBe(false);
    expect(data.library.history).toEqual([
      expect.objectContaining({ raw: "红胁蓝尾鸲" }),
    ]);
    const load = (buffer: Buffer) =>
      page.getByLabel("选择备份").setInputFiles({
        buffer,
        name: "data.json",
        mimeType: "application/json",
      });
    for (const bad of [
      "{",
      JSON.stringify({ ...data, schema: 9 }),
      buf.toString().replace("蓝", "白"),
    ]) {
      await load(Buffer.from(bad));
      await expect(book).toContainText("未修改记录");
      await expect(button("合并恢复")).toHaveCount(0);
    }
    await load(buf);
    await expect(book).toContainText("本机 · 收藏 1 · 历史 1");
    await button("合并恢复").click();
    await expect(book).toContainText("恢复完成");
    await book.getByRole("button", { name: "收藏", exact: true }).click();
    await book.getByText("保存时快照", { exact: true }).click();
    await button("取消收藏").click();
    await expect(book).toContainText("暂无收藏");
    await button("历史").click();
    await book.getByText(/历史设置/).click();
    await book.getByText("保存时快照", { exact: true }).click();
    await button("删除历史").click();
    await expect(book).toContainText("暂无历史");
    await page.getByLabel(/记录最近/).click();
    await expect(page.getByLabel(/记录最近/)).toBeChecked();
    await button("备份与恢复").click();
    await load(buf);
    await expect(book).toContainText("本机 · 收藏 0 · 历史 0");
    await page.getByLabel(/覆盖全部/).check();
    page.once("dialog", (d) => d.accept());
    await button("确认覆盖").click();
    await expect(book).toContainText("恢复完成");
    await button("历史").click();
    await book.getByText(/历史设置/).click();
    await expect(page.getByLabel(/记录最近/)).not.toBeChecked();
    await expect(book).toContainText("红胁蓝尾鸲");
    await book.getByRole("button", { name: "收藏", exact: true }).click();
    await button("按原输入重查").click();
    await expect(page.locator("article h2[lang=ja]")).toHaveText("ルリビタキ");
    await expect(
      page.getByRole("button", {
        name: "收藏此鸟",
        exact: true,
        pressed: true,
      }),
    ).toBeVisible();
  });
