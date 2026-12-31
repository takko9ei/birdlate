import { test, expect } from "@playwright/test";
for (const width of [390, 1280])
  test(
    "IOC bilingual field and range " + width,
    async ({ page, context, browserName }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({
        timeout: 60000,
      });
      const list = page.getByLabel("查询名录");
      const box = page.getByRole("searchbox");
      const rows = page.locator("article h2");
      await list.selectOption("ioc");
      await box.fill("红胁蓝尾鸲");
      await expect(rows).toHaveText([
        /^红胁蓝尾鸲 .*藍尾鴝/,
        "ルリビタキ",
        "Red-flanked Bluetail",
        "Tarsiger cyanurus",
      ]);
      await page.getByRole("button", { name: "English", exact: true }).click();
      await expect(rows).toHaveCount(3);
      await expect(box).toHaveValue("红胁蓝尾鸲");
      await page.getByRole("button", { name: "English", exact: true }).click();
      await page.getByRole("button", { name: "放大日本語" }).click();
      await expect(page.locator("dialog h1")).toHaveText("ルリビタキ");
      await page.keyboard.press("Escape");
      await page.locator("article summary").first().click();
      await expect(
        page.getByText(/Tarsiger_cyanurus.*VernacularName.*zho/),
      ).toBeVisible();
      if (browserName === "chromium")
        await page.screenshot({
          path: "docs/ioc-" + width + ".png",
          fullPage: true,
        });
      await box.fill("红尾水鸲");
      await expect(page.locator("h2[lang=ja]")).toHaveText("カワビタキ");
      await context.setOffline(true);
      await page.close();
      const p = await context.newPage();
      await p.goto("/");
      await expect(p.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 15000 });
      const search = p.getByRole("searchbox");
      await expect(p.getByLabel("查询名录")).toHaveValue("ioc");
      for (const [q, la] of [
        ["かわびたき", "Phoenicurus fuliginosus"],
        ["ルリビタキ", "Tarsiger cyanurus"],
        ["藍尾鴝〔紅脇藍尾鴝，藍尾林鴝〕", "Tarsiger cyanurus"],
      ]) {
        await search.fill(q);
        await expect(p.locator("h2[lang=la]")).toHaveText(la);
      }
      await search.fill("ノドジロタンビハリオアマツバメ");
      await expect(p.locator("[data-candidate]")).toHaveCount(2);
      await search.fill("小雨燕");
      await expect(p.locator("[data-candidate]")).toHaveCount(2);
      await expect(p.getByRole("button", { name: /复制整组/ })).toHaveCount(0);
      await p.getByText(/搜索范围/).click();
      await p.getByLabel(/严格模式/).check();
      await search.fill("Apus affinis");
      const scope = p.locator("aside");
      await expect(scope).toContainText("归入较广范围");
      await expect(scope).toContainText("AviList v2026 · 归属物种");
      await expect(scope).toContainText("严格模式下等价译名留空");
      await p.getByLabel("查询名录").selectOption("av");
      await expect(search).toHaveValue("Apus affinis");
      await expect(p.locator("aside")).toContainText("Apus nipalensis");
      await expect(p.locator("aside")).toContainText("2026-051");
      await expect(p.locator("aside button")).toHaveCount(0);
    },
  );
