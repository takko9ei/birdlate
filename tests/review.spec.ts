import { test, expect } from "@playwright/test";
import { readyDesk, deskURL, button, closeDesk, settingsDesk } from "./desk";
test("offline review retains original rows, corrections, single query and focus", async ({
  page: p,
  context,
}, info) => {
  test.setTimeout(150000);
  p.setDefaultTimeout(9000);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(deskURL);
  await readyDesk(p);
  await context.setOffline(true);
  const btn = (name: string) => button(p, name);
  const snap = (key: string) =>
    p.screenshot({ path: info.outputPath(key + ".png") });
  const field = p.getByRole("searchbox");
  await settingsDesk(p, "输入与搜索范围");
  await p.getByRole("checkbox", { name: "English" }).uncheck();
  await closeDesk(p);
  await expect(p.getByText(/仅搜索了/)).toBeVisible();
  await field.fill("小雨燕");
  await expect(p.locator("[data-candidate]").first()).toBeVisible();
  await expect(p.getByText(/仅搜索了/)).toBeVisible();
  await btn("不限语言重新搜索").click();
  await field.fill("Mallard");
  await btn("收藏此鸟").click();
  await p
    .getByRole("button", { name: "收藏此鸟", exact: true, pressed: true })
    .waitFor();
  await field.fill("Prigogine's Double-collared Sunbird");
  await btn("收藏此鸟").click();
  await p
    .getByRole("button", { name: "收藏此鸟", exact: true, pressed: true })
    .waitFor();
  await btn("收藏").click();
  const filter = p.getByLabel("筛选收藏");
  await filter.fill("マガモ");
  await expect(
    p.getByRole("dialog").getByRole("heading", { name: "Mallard" }),
  ).toBeVisible();
  await expect(
    p.getByRole("dialog").getByRole("heading", { name: /Prigogine/ }),
  ).toHaveCount(0);
  await filter.clear();
  for (const width of [320, 375, 390, 430, 768, 1280, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    for (const colorScheme of ["light", "dark"] as const) {
      await p.emulateMedia({ colorScheme });
      await snap("book" + width + colorScheme);
      expect(
        await p
          .getByRole("dialog")
          .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
      ).toBe(true);
    }
  }
  await btn("关闭个人记录").click();
  await btn("批量").click();
  const raw =
    "Mallard\nxyz-no-match\n小雨燕\n\nMallard\nPrigogine's Double-collared Sunbird";
  await p.getByLabel("批量原文").fill(raw);
  await btn("查询鸟单").click();
  await expect(p.locator("tbody tr")).toHaveCount(6);
  for (const width of [320, 375, 390, 430, 768, 1280, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    for (const colorScheme of ["light", "dark"] as const) {
      await p.emulateMedia({ colorScheme });
      await snap("review" + width + colorScheme);
      expect(
        await p
          .getByRole("dialog")
          .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
      ).toBe(true);
    }
  }
  await p.setViewportSize({ width: 390, height: 420 });
  await p.getByText(/只看异常/).click();
  const fix = btn("校正 2");
  await expect(fix).toBeInViewport({ ratio: 1 });
  await fix.click();
  const editor = p.getByLabel("改查名称");
  await expect(editor).toBeFocused();
  await editor.press("Escape");
  await expect(fix).toBeFocused();
  await fix.click();
  await editor.fill("マガモ");
  await snap("edit");
  await editor.press("Enter");
  await expect(p.getByText("第 2 行已移出异常列表")).toBeVisible();
  await expect(p.getByRole("button", { name: /只看异常/ })).toBeFocused();
  await btn("编辑原文").click();
  await expect(p.getByLabel("批量原文")).toHaveValue(raw);
  await p.getByLabel("批量原文").fill("different");
  await btn("返回结果").click();
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await btn("复制全部 TSV").click();
  const data = (await p.getByLabel("鸟单 TSV").inputValue())
    .split("\n")
    .map((r) => r.split("\t"));
  expect(data.map((r) => r[0])).toEqual(raw.split("\n"));
  expect(data[1][4]).toBe("Anas platyrhynchos");
  expect(data[1][6]).toBe("マガモ");
  expect(data[2].slice(1, 5)).toEqual(["", "", "", ""]);
  await btn("撤销").click();
  await expect(fix).toBeFocused();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByText(/候选 2 · 核对/).click();
  await p.locator("tbody summary").filter({ hasText: "出处" }).first().click();
  await expect(p.locator("tbody")).toContainText("VernacularName.tsv");
  await snap("candidates");
  await closeDesk(p);
  await expect(field).toHaveValue("Prigogine's Double-collared Sunbird");
});
