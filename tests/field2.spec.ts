import { test, expect } from "@playwright/test";
test("field desk • offline navigation, languages, evidence and reach", async ({
  page: p,
  context,
  browserName,
}, info) => {
  test.setTimeout(180000);
  p.setDefaultTimeout(7000);
  const url = process.env.BIRDLATE_TEST_URL || "/";
  const shot = (name: string) =>
    p.screenshot({ path: info.outputPath(name + ".png") });
  const btn = (name: string) => p.getByRole("button", { name, exact: true });
  await p.goto(url);
  await expect(p.locator("[data-offline-status]")).toContainText("✓ 离线就绪", {
    timeout: 60000,
  });
  await context.setOffline(true);
  await p.reload();
  const box = p.getByRole("searchbox"),
    ja = p.locator("article h2[lang=ja] button"),
    article = p.locator("article");
  await p.setViewportSize({ width: 390, height: 844 });
  await expect(article.getByText("试查一个鸟名")).toBeVisible({
    timeout: 30000,
  });
  await shot("empty");
  await box.fill("Mallard");
  await expect(ja).toHaveText("マガモ");
  await shot("start");
  console.log(
    "390×844",
    await article
      .locator("h2 button")
      .evaluateAll((rows) =>
        rows.map((n) => [
          n.lang || n.parentElement!.lang,
          n.getBoundingClientRect().top,
          n.getBoundingClientRect().height,
        ]),
      ),
  );
  for (const el of await p.locator("button:visible, summary:visible").all()) {
    const b = await el.boundingBox();
    if (b)
      expect
        .soft(Math.min(b.width, b.height), await el.innerText())
        .toBeGreaterThanOrEqual(43.99);
  }
  await box.focus();
  await p.setViewportSize({ width: 390, height: 420 });
  await expect(btn("记录")).toBeHidden();
  await expect(ja).toBeInViewport();
  await shot("short");
  await box.press("Enter");
  await expect(btn("记录")).toBeVisible();
  await p.setViewportSize({ width: 390, height: 844 });
  if (browserName === "chromium")
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await ja.click();
  await expect(p.getByText(/已复制 · マガモ/)).toBeVisible();
  if (browserName === "chromium")
    expect(await p.evaluate(() => navigator.clipboard.readText())).toBe(
      "マガモ",
    );
  await btn("放大日本語").click();
  await p.keyboard.press("Escape");
  await expect(btn("放大日本語")).toBeFocused();
  await p.getByText("来源信息", { exact: true }).click();
  await expect(article).toContainText("IOC 等范围补名");
  await shot("source");
  const bookmark = btn("收藏此鸟");
  await expect(bookmark).toHaveAttribute("aria-pressed", "false");
  await bookmark.press("Enter");
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await expect(bookmark).toBeFocused();
  await shot("bookmarked");
  await bookmark.press("Space");
  await expect(bookmark).toHaveAttribute("aria-pressed", "false");
  await expect(bookmark).toBeFocused();
  await bookmark.press("Enter");
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await btn("收藏").click();
  await expect(p.getByRole("dialog")).toContainText("Mallard");
  await btn("关闭个人记录").click();
  await btn("记录").click();
  await expect(btn("历史")).toHaveAttribute("aria-pressed", "true");
  await btn("关闭个人记录").click();
  await expect(p.locator("header button")).toHaveCount(1);
  await btn("设置").click();
  await p.getByRole("button", { name: /显示语言与顺序/ }).click();
  await btn("移除中文").click();
  await expect(btn("移除日本語")).toBeFocused();
  await btn("移除日本語").click();
  await btn("＋ 添加语言").click();
  await btn("＋ 日本語").click();
  await expect(btn("＋ 中文")).toBeFocused();
  await btn("＋ 中文").click();
  await expect(btn("调整中文位置 · 排序")).toBeFocused();
  await btn("调整日本語位置 · 排序").press("Enter");
  await btn("1").click();
  await expect(p.locator("li[data-lang]").first()).toHaveAttribute(
    "data-lang",
    "ja",
  );
  await shot("languages");
  await p.getByText("语言组合", { exact: true }).click();
  await expect(p.getByLabel("组合名称")).toHaveCount(0);
  await btn("资料整理").click();
  await btn("关闭").click();
  await expect(box).toHaveValue("Mallard");
  await btn("设置").click();
  await shot("settings");
  await btn("来源、地区与匹配").click();
  await p.getByLabel(/严格模式/).check();
  await btn("关闭").click();
  await expect(article).toContainText("原表缺名");
  await expect(ja).toHaveCount(0);
  await btn("设置").click();
  await btn("来源、地区与匹配").click();
  await p.getByLabel(/严格模式/).uncheck();
  await btn("关闭").click();
  for (const name of ["小嘴乌鸦", "大嘴乌鸦"]) {
    await box.fill(name);
    await expect(article.locator("aside")).toContainText(name);
    await expect(article.locator("h2 button")).toHaveCount(0);
    await shot(name);
  }
  await box.fill("小雨燕");
  await expect(p.locator("[data-candidate]").first()).toBeVisible();
  await shot("ambiguous");
  await box.fill("Prigogine's Double-collared Sunbird");
  await expect(article.locator("h2[lang=en]")).toContainText("Double-collared");
  for (const width of [320, 375, 390, 430, 768, 1280, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    for (const colorScheme of ["light", "dark"] as const) {
      await p.emulateMedia({ colorScheme });
      await shot(width + colorScheme);
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
  await btn("批量").click();
  await p.getByLabel("批量原文").fill("Mallard\n\nMallard");
  await btn("查询鸟单").click();
  await expect(p.locator("tbody tr")).toHaveCount(3);
  await btn("关闭").click();
  await btn("批量").click();
  await expect(p.locator("tbody tr")).toHaveCount(3);
});
test("desktop drag, selection, presets, source controls, reflow and axe", async ({
  page: p,
}, info) => {
  test.setTimeout(150000);
  p.setDefaultTimeout(10000);
  await p.goto(process.env.BIRDLATE_TEST_URL || "/");
  await expect(p.locator("[data-offline-status]")).toContainText("✓ 离线就绪", {
    timeout: 60000,
  });
  const btn = (name: string) => p.getByRole("button", { name, exact: true });
  const input = p.getByRole("searchbox");
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const audit = async () =>
    expect
      .soft(
        await p.evaluate(async () =>
          (
            await (window as any).axe.run({
              runOnly: {
                type: "tag",
                values: [
                  "wcag2a",
                  "wcag2aa",
                  "wcag21a",
                  "wcag21aa",
                  "wcag22aa",
                ],
              },
            })
          ).violations.map((v: any) => [v.id, v.nodes[0].target]),
        ),
      )
      .toEqual([]);
  await input.focus();
  await input.dispatchEvent("compositionstart");
  await input.fill("かわ");
  await input.press("Enter");
  await expect(input).toBeFocused();
  await expect(p.locator("[data-candidate]")).toHaveCount(0);
  await input.fill("かわせみ");
  await input.dispatchEvent("compositionend");
  await expect(btn("カワセミ")).toBeVisible();
  await input.fill("マガモ");
  await expect(btn("Mallard")).toBeVisible();
  await audit();
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await btn("Mallard").evaluate((el) => {
    const s = window.getSelection()!;
    s.selectAllChildren(el);
    (el as HTMLElement).click();
  });
  await expect(p.getByLabel("手动复制名称")).toHaveCount(0);
  await p.evaluate(() => window.getSelection()?.removeAllRanges());
  await btn("Mallard").press("Enter");
  await expect(p.getByLabel("手动复制名称")).toHaveValue("Mallard");
  await expect(p.locator("header button")).toHaveCount(1);
  await btn("设置").click();
  await p.getByRole("button", { name: /显示语言与顺序/ }).click();
  await audit();
  await btn("调整学名位置 · 排序").dragTo(btn("调整中文位置 · 排序"));
  await expect(p.locator("li[data-lang]").first()).toHaveAttribute(
    "data-lang",
    "la",
  );
  await p.getByText("语言组合", { exact: true }).click();
  await btn("保存为新组合").click();
  await p.getByLabel("组合名称").fill("野外");
  await btn("保存当前组合").click();
  await btn("中日").click();
  await btn("野外").click();
  await btn("关闭").click();
  await btn("设置").click();
  await btn("复制与导出").click();
  await p.getByLabel("整组用制表符分隔").check();
  await btn("关闭").click();
  await btn("复制整组").click();
  await expect(p.getByLabel("手动复制名称")).toHaveValue(
    "Anas platyrhynchos\t绿头鸭 ／ 綠頭鴨\tマガモ\tMallard",
  );
  await btn("设置").click();
  await btn("输入与搜索范围").click();
  await p.getByRole("checkbox", { name: "日本語" }).uncheck();
  await btn("关闭").click();
  await expect(p.getByText(/仅搜索了/)).toBeVisible();
  await btn("不限语言重新搜索").click();
  await expect(btn("Mallard")).toBeVisible();
  await btn("AviList v2026").click();
  await p.getByLabel("查询名录").selectOption("ioc");
  await btn("关闭").click();
  await expect(btn("IOC 15.1")).toBeVisible();
  await expect(input).toHaveValue("マガモ");
  await btn("设置").click();
  await btn("数据与离线").click();
  await expect(p.locator("[data-offline-status]")).toBeVisible();
  await btn("关闭").click();
  await p.setViewportSize({ width: 320, height: 700 });
  await p.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await p.screenshot({ path: info.outputPath("zoom.png") });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
