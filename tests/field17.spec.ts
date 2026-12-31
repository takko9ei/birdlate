import { test, expect } from "@playwright/test";
test("real session examples, palettes and field controls", async ({
  page: p,
  context,
}, info) => {
  test.setTimeout(125000);
  const url = process.env.PAGES_TEST
    ? (process.env.BIRDLATE_TEST_URL ?? "http://127.0.0.1:4189/birdlate/")
    : "/";
  await p.goto(url);
  const icon = await p.locator('link[rel="icon"]').getAttribute("href");
  expect(icon).toBe(new URL("192.png", p.url()).pathname);
  const response = await p.request.get(new URL(icon!, p.url()).href);
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"]).toContain("image/png");
  await expect(p.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  const input = p.getByRole("searchbox", { name: "搜索鸟名" }),
    examples = p.locator("article button"),
    list = p.getByLabel("查询名录"),
    group = p.getByRole("group", { name: "显示名称" });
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
      expect(
        await group
          .locator("button")
          .evaluateAll((bs) =>
            bs.every(
              (b) =>
                b.getBoundingClientRect().width >= 44 &&
                b.getBoundingClientRect().height >= 44,
            ),
          ),
      ).toBe(true);
      const bottom = await p.getByText(/本机中日名称 · 未安装/).boundingBox();
      expect(bottom!.y + bottom!.height).toBeGreaterThan(790);
      await p.screenshot({
        path: info.outputPath(width + colorScheme + ".png"),
      });
    }
  }
  const fold = group.locator("button").first();
  await fold.focus();
  await fold.press("Space");
  await expect(group.locator("button")).toHaveCount(1);
  await fold.press("Enter");
  const en = group.getByRole("button", { name: "English" });
  await en.click();
  await expect(en).toHaveAttribute("aria-pressed", "false");
  await en.click();
  expect(await get()).toEqual(start);
  await p.keyboard.press("Control+k");
  await expect(input).toBeFocused();
  for (const term of start) {
    await input.fill(term!);
    await expect(p.locator("article h2[lang=la]")).toBeVisible();
    await input.clear();
    expect(await get()).toEqual(start);
  }
  await list.selectOption("ioc");
  const other = await get();
  expect(other).not.toEqual(start);
  await examples.first().click();
  await expect(p.locator("article h2[lang=la]")).toBeVisible();
  await input.clear();
  await list.selectOption("av");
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
