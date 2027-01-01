import { closeDesk, deskURL, listDesk, readyDesk, settingsDesk } from "./desk";
import { test, expect } from "@playwright/test";
test("offline audited scope, regional gaps, histories and candidate collisions", async ({
  page: p,
  context,
  browserName,
}, info) => {
  test.setTimeout(120000);
  const width = browserName === "chromium" ? 1280 : 390;
  await p.setViewportSize({ width, height: 900 });
  await p.goto(deskURL);
  await readyDesk(p);
  await context.setOffline(true);
  await p.reload();
  await readyDesk(p, 15000);
  const input = p.getByRole("searchbox");
  const card = p.locator("article");
  const ask = async (q: string) => {
    await input.fill(q);
    await expect(input).toHaveValue(q);
  };
  await ask("Tarsiger cyanurus");
  await listDesk(p, "av", "ioc");
  await expect(input).toHaveValue("Tarsiger cyanurus");
  await expect(card.locator("h2[lang=ja]")).toHaveText("ルリビタキ");
  await expect(card.locator("aside")).toContainText("E54B8DEE");
  await settingsDesk(p, "来源、地区与匹配");
  await p.getByLabel("中文地区").selectOption("香港");
  await closeDesk(p);
  await expect(card.locator("h2[lang=zh]")).toContainText("暂无地区来源");
  await expect(card.locator("h2[lang=zh] button")).toHaveCount(0);
  await listDesk(p, "av", "av");
  await settingsDesk(p, "来源、地区与匹配");
  await p.getByLabel(/允许 IOC/).check();
  await closeDesk(p);
  await expect(card).toContainText("等范围补名");
  await expect(card.locator("h2[lang=ja]")).toHaveText("ルリビタキ");
  await settingsDesk(p, "来源、地区与匹配");
  await p.getByLabel(/严格模式/).check();
  await closeDesk(p);
  await expect(card.locator("h2[lang=ja]")).toHaveText("原表缺名");
  await listDesk(p, "av", "ioc");
  for (const [name, proof] of [
    ["Apus affinis", "Apus nipalensis"],
    ["Ocreatus underwoodii", "Ocreatus addae"],
    ["Tringa inornata", "2026-067"],
    ["Egretta garzetta", "Egretta dimorpha"],
  ]) {
    await ask(name);
    await expect(card.locator("aside")).toContainText(proof);
    await expect(card.locator("h2")).toHaveCount(0);
    await expect(card.getByRole("button", { name: /复制/ })).toHaveCount(0);
    if (name === "Apus affinis") {
      const choice = card.getByText("查看候选原记录 · House Swift", {
        exact: true,
      });
      await choice.click();
      await expect(card.locator("aside")).toContainText("小白腰雨燕");
      await expect(card.getByRole("button", { name: /复制/ })).toHaveCount(0);
      await card.scrollIntoViewIfNeeded();
      await p.screenshot({ path: info.outputPath("scope-" + width + ".png") });
    }
  }
  await listDesk(p, "ioc", "av");
  await ask("Tringa semipalmata");
  await expect(card.locator("aside")).toContainText("Tringa inornata");
  await expect(card.locator("aside")).toContainText("候选齐全");
  await ask("小雨燕");
  await expect(p.locator("[data-candidate]")).toHaveCount(2);
  await expect(p.locator("[data-candidate]").first()).toContainText(
    "Distribution.tsv",
  );
  await ask("House Wren");
  await expect(card.locator("aside")).toContainText("Grenada Wren");
  await expect(card.locator("aside small")).toHaveCount(7);
  await expect(card.getByRole("button", { name: /复制/ })).toHaveCount(0);
  await ask("カワビタキ");
  await expect(card.locator("aside")).toContainText("1850B440");
  await expect(card.locator("h2[lang=en]")).toHaveText(
    "Plumbeous Water Redstart",
  );
  await expect(card.locator("h2[lang=ja]")).toHaveText("原表缺名");
});
