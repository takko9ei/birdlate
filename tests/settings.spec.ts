import { closeDesk, deskURL, readyDesk, settingsDesk } from "./desk";
import { test, expect } from "@playwright/test";
for (const width of [360, 1280])
  test("preferences " + width, async ({ page, context, browserName }, info) => {
    await page.setViewportSize({ width, height: 850 });
    await page.addInitScript(() =>
      Object.defineProperty(navigator.storage, "persist", {
        value: async () => false,
      }),
    );
    await page.goto(deskURL);
    await readyDesk(page);
    await settingsDesk(page, "数据与离线");
    await page.getByRole("button", { name: "版本、覆盖与诊断" }).click();
    await expect(page.getByText(/未获准/)).toBeVisible();
    await closeDesk(page);
    const input = page.getByRole("searchbox");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await input.fill("Common Kingfisher");
    await settingsDesk(page, "显示语言与顺序");
    await page.getByText("语言组合", { exact: true }).click();
    await button("中日").click();
    await button("调整日本語位置 · 排序").click();
    await button("1").click();
    const rows = page.locator("article h2");
    await expect(rows).toHaveText(["カワセミ", "普通翠鸟 ／ 普通翠鳥"]);
    const title = page.getByLabel("组合名称");
    await button("保存为新组合").click();
    await title.fill("野外");
    await button("保存当前组合").click();
    await button("重命名").click();
    await title.fill("东京");
    await button("确认改名").click();
    await button("资料整理").click();
    await expect(rows).toHaveCount(4);
    await button("东京").click();
    await closeDesk(page);
    await expect(rows).toHaveText(["カワセミ", "普通翠鸟 ／ 普通翠鳥"]);
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await button("复制整组").click();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        "カワセミ\n普通翠鸟 ／ 普通翠鳥",
      );
      await page.screenshot({
        path: info.outputPath("options-" + width + ".png"),
        fullPage: true,
      });
    }
    await settingsDesk(page, "输入与搜索范围");
    for (const l of ["学名", "中文", "English"])
      await page.getByRole("checkbox", { name: l, exact: true }).uncheck();
    await expect(page.getByRole("checkbox", { name: "日本語" })).toBeDisabled();
    await closeDesk(page);
    await expect(rows).toHaveText(["当前名称包暂无匹配"]);
    await expect(input).toHaveValue("Common Kingfisher");
    await input.fill("かわせみ");
    await expect(rows).toHaveText(["カワセミ", "普通翠鸟 ／ 普通翠鳥"]);
    await settingsDesk(page, "来源、地区与匹配");
    await page.getByLabel(/严格模式/).check();
    await closeDesk(page);
    await expect(rows).toHaveText(["原表缺名", "原表缺名"]);
    await expect(page.getByRole("button", { name: /复制整组/ })).toBeDisabled();
    await context.setOffline(true);
    await page.reload();
    await expect(button("仅搜索了日本語")).toBeVisible();
    await input.fill("カワセミ");
    await expect(rows).toHaveText(["原表缺名", "原表缺名"]);
    await settingsDesk(page, "显示语言与顺序");
    await button("＋ 添加语言").click();
    await button("＋ 学名").click();
    await button("移除中文").click();
    await button("移除日本語").click();
    await expect(button("移除学名")).toBeDisabled();
    await closeDesk(page);
    await expect(rows).toHaveText(["Alcedo atthis"]);
    await settingsDesk(page, "显示语言与顺序");
    await page.getByText("语言组合", { exact: true }).click();
    await button("删除").click();
    await expect(button("东京")).toHaveCount(0);
  });
test("IME and late Worker result", async ({ page }) => {
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (data: any) {
      if (data.raw === "Mallard")
        setTimeout(() => {
          send.call(this, data, []);
          document.title = "sent";
        }, 300);
      else send.call(this, data, []);
    };
  });
  await page.goto(deskURL);
  await readyDesk(page);
  const input = page.getByRole("searchbox");
  await input.fill("Mallard");
  await input.dispatchEvent("compositionstart");
  await input.fill("かわ");
  await input.press("Enter");
  await expect(page).toHaveTitle("sent");
  await expect(page.locator("[data-candidate]")).toHaveCount(0);
  await input.fill("かわせみ");
  await input.dispatchEvent("compositionend");
  await expect(page.locator("article h2[lang=ja]")).toHaveText("カワセミ");
  await input.fill("Mallard");
  await input.fill("普通翠鸟");
  await page.waitForTimeout(600);
  await expect(page.locator("article h2[lang=ja]")).toHaveText("カワセミ");
});
