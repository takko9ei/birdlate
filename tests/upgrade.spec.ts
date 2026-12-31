import { test, expect } from "@playwright/test";
import { site } from "./local-site";
import { resolve } from "node:path";
test("0.4 real offline install, 0.6 upgrade and disconnected rollback", async ({
  context,
  page,
}) => {
  test.skip(
    !process.env.LEGACY_DIST,
    "Set LEGACY_DIST to the verified 0.4 dist directory",
  );
  test.setTimeout(150000);
  const { config, url, close } = await site(process.env.LEGACY_DIST!);
  try {
    await page.goto(url);
    await expect(page.getByText(/✓ 离线就绪.*dual-1/)).toBeVisible({
      timeout: 60000,
    });
    await page.getByLabel("查询名录").selectOption("ioc");
    await page.getByRole("searchbox").fill("红胁蓝尾鸲");
    await expect(page.locator("h2[lang=ja]")).toHaveText("ルリビタキ");
    config.root = resolve("apps/web/dist");
    // Browser check for shell updates, then release all clients of 0.4.
    await page.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      await r.update();
    });
    await page.waitForFunction(
      async () => !!(await navigator.serviceWorker.getRegistration())?.waiting,
    );
    await page.close();
    // Allow the waiting worker to activate after the last legacy client closes.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const p = await context.newPage();
    await p.goto(url);
    const panel = p.locator("footer summary");
    await expect(panel).toContainText("dual-1", { timeout: 15000 });
    await panel.click();
    await expect(p.getByLabel("查询名录")).toHaveValue("ioc");
    await p.getByRole("searchbox").fill("红胁蓝尾鸲");
    await expect(p.getByText("收藏此鸟")).toBeEnabled({ timeout: 10000 });
    await p.getByText("收藏此鸟").click();
    await expect(p.getByText("已收藏 · 取消")).toBeVisible();
    await p.getByRole("button", { name: /安装更新/ }).click();
    await expect(panel).toContainText("dual-2", { timeout: 30000 });
    await expect(p.getByRole("button", { name: /回退到 dual-1/ })).toBeVisible({
      timeout: 15000,
    });
    await p.getByText("收藏与历史").click();
    await expect(p.getByRole("dialog")).toContainText("待复核");
    await expect(p.getByText("按原输入重查")).toHaveCount(0);
    await p.getByLabel("关闭个人记录").click();
    await context.setOffline(true);
    await p.getByRole("button", { name: /回退到 dual-1/ }).click();
    await expect(panel).toContainText("dual-1", { timeout: 30000 });
    await p.reload();
    await expect(p.getByText(/✓ 离线就绪.*dual-1/)).toBeVisible({
      timeout: 15000,
    });
    await p.getByText("收藏与历史").click();
    await expect(p.getByRole("dialog")).toContainText("保存时快照");
    await p.getByLabel("关闭个人记录").click();
    await p.getByRole("searchbox").fill("ルリビタキ");
    await expect(p.locator("article h2[lang=la]")).toHaveText(
      "Tarsiger cyanurus",
    );
  } finally {
    close();
  }
});
