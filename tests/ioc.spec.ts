import {
  button,
  closeDesk,
  deskURL,
  listDesk,
  readyDesk,
  settingsDesk,
} from "./desk";
import { test, expect } from "@playwright/test";
for (const width of [390, 1280])
  test(
    "IOC bilingual field and range " + width,
    async ({ page, context, browserName }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(deskURL);
      await readyDesk(page);
      const box = page.getByRole("searchbox");
      const rows = page.locator("article h2");
      await listDesk(page, "ioc");
      await box.fill("红胁蓝尾鸲");
      await expect(rows).toHaveText([
        /^红胁蓝尾鸲 .*藍尾鴝/,
        "ルリビタキ",
        "Red-flanked Bluetail",
        "Tarsiger cyanurus",
      ]);
      await settingsDesk(page, "显示语言与顺序");
      await button(page, "移除English").click();
      await closeDesk(page);
      await expect(rows).toHaveCount(3);
      await expect(box).toHaveValue("红胁蓝尾鸲");
      await settingsDesk(page, "显示语言与顺序");
      await button(page, "＋ 添加语言").click();
      await button(page, "＋ English").click();
      await closeDesk(page);
      await page.getByRole("button", { name: "放大日本語" }).click();
      await expect(page.locator("dialog h1")).toHaveText("ルリビタキ");
      await page.keyboard.press("Escape");
      await page.locator("article summary").first().click();
      await expect(
        page.getByText(/Tarsiger_cyanurus.*VernacularName.*zho/),
      ).toBeVisible();
      if (browserName === "chromium")
        await page.screenshot({
          path: info.outputPath("ioc-" + width + ".png"),
          fullPage: true,
        });
      await box.fill("红尾水鸲");
      await expect(page.locator("h2[lang=ja]")).toHaveText("カワビタキ");
      await context.setOffline(true);
      await page.close();
      const p = await context.newPage();
      await p.goto(deskURL);
      await readyDesk(p, 15000);
      const search = p.getByRole("searchbox");
      await expect(button(p, "IOC 15.1")).toBeVisible();
      await button(p, "IOC 15.1").click();
      await expect(p.getByLabel("查询名录")).toHaveValue("ioc");
      await closeDesk(p);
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
      await settingsDesk(p, "来源、地区与匹配");
      await p.getByLabel(/严格模式/).check();
      await closeDesk(p);
      await search.fill("Apus affinis");
      const scope = p.locator("aside");
      await expect(scope).toContainText("归入较广范围");
      await expect(scope).toContainText("AviList v2026 · 归属物种");
      await expect(scope).toContainText("严格模式下等价译名留空");
      await listDesk(p, "av");
      await expect(search).toHaveValue("Apus affinis");
      await expect(p.locator("aside")).toContainText("Apus nipalensis");
      await expect(p.locator("aside")).toContainText("2026-051");
      await expect(p.locator("aside button")).toHaveCount(0);
    },
  );
