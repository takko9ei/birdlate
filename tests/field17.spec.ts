import {
  button,
  closeDesk,
  deskURL,
  listDesk,
  readyDesk,
  settingsDesk,
} from "./desk";
import { test, expect } from "@playwright/test";
test("real session examples, palettes and field controls", async ({
  page: p,
  context,
}, info) => {
  test.setTimeout(125000);
  await p.goto(deskURL);
  const icon = await p.locator('link[rel="icon"]').getAttribute("href");
  expect(icon).toBe(new URL("tab.png", p.url()).pathname);
  const response = await p.request.get(new URL(icon!, p.url()).href);
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"]).toContain("image/png");
  await readyDesk(p);
  await context.setOffline(true);
  const input = p.getByRole("searchbox", { name: "搜索鸟名" }),
    examples = p.locator("article button");
  const get = async () => {
    await expect(examples).toHaveCount(3, { timeout: 15000 });
    return [
      await input.getAttribute("placeholder"),
      ...(await examples.allTextContents()),
    ];
  };
  const start = await get();
  expect(new Set(start).size).toBe(4);
  await expect(p.locator("article")).not.toContainText(/导入|补名|11,172/);
  for (const width of [360, 390, 768, 1280, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    for (const colorScheme of ["light", "dark"] as const) {
      await p.emulateMedia({ colorScheme });
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await expect(
        p.getByRole("button", { name: "显示语言与顺序" }),
      ).toBeHidden();
      await expect(
        p.getByRole("button", { name: /本机中日名称/ }),
      ).toBeHidden();
      await settingsDesk(p, "显示语言与顺序");
      const targets = p.getByRole("dialog").getByRole("button");
      expect(
        await targets.evaluateAll((buttons) =>
          buttons.every((b) => {
            const rect = b.getBoundingClientRect();
            return rect.width >= 44 && rect.height >= 44;
          }),
        ),
      ).toBe(true);
      await closeDesk(p);
      await p.screenshot({
        path: info.outputPath(width + colorScheme + ".png"),
      });
    }
  }
  await settingsDesk(p, "显示语言与顺序");
  await expect(button(p, "＋ English")).toBeHidden();
  await button(p, "移除English").press("Space");
  const add = button(p, "＋ 添加语言");
  await expect(add).toHaveAttribute("aria-expanded", "false");
  await add.press("Enter");
  await button(p, "＋ English").click();
  await expect(button(p, "移除English")).toBeVisible();
  await closeDesk(p);
  expect(await get()).toEqual(start);
  await p.keyboard.press("Control+k");
  await expect(input).toBeFocused();
  for (const term of start) {
    await input.fill(term!);
    await expect(p.locator("article h2[lang=la]")).toBeVisible();
    await input.clear();
    expect(await get()).toEqual(start);
  }
  await listDesk(p, "ioc");
  const other = await get();
  expect(other).not.toEqual(start);
  await examples.first().click();
  await expect(p.locator("article h2[lang=la]")).toBeVisible();
  await input.clear();
  await listDesk(p, "av");
  await expect(input).toHaveAttribute("placeholder", start[0]!);
  await p.reload();
  expect(await get()).toEqual(start);
  await p.setViewportSize({ width: 390, height: 844 });
  await input.fill("Prigogine's Double-collared Sunbird");
  await expect(p.locator("article h2[lang=en]")).toHaveText(
    "Prigogine's Double-collared Sunbird",
  );
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
