import { test, expect } from "@playwright/test";
test("offline reference records, containment, overlap, no automatic translation", async ({
  page,
  context,
  browserName,
}) => {
  test.setTimeout(125000);
  const url = process.env.PAGES_TEST ? "http://127.0.0.1:4189/birdlate/" : "/";
  await page.setViewportSize({
    width: browserName === "webkit" ? 390 : 1280,
    height: 844,
  });
  await page.goto(url);
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  await page.close();
  const p = await context.newPage();
  await p.goto(url);
  await expect(p.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 30000 });
  const input = p.getByRole("searchbox"),
    card = p.locator("article"),
    aside = card.locator("aside");
  for (const [zh, ja, la, code] of [
    ["小嘴乌鸦", "ハシボソガラス", "Corvus corone", "26FB62DA"],
    ["大嘴乌鸦", "ハシブトガラス", "Corvus macrorhynchos", "8891E279"],
    ["冠小嘴乌鸦", "ズキンガラス", "Corvus corone", "F13D8350"],
    ["白鹭", "コサギ", "Egretta garzetta", ""],
  ]) {
    for (const q of [zh, ja]) {
      await input.fill(q);
      await expect(aside.getByText(ja, { exact: true })).toBeVisible();
      await expect(aside.locator("[lang=zh]").first()).toContainText(zh);
      await expect(aside).toContainText("归入较广范围");
      await expect(aside.locator("i").last()).toHaveText(la);
      if (code) await expect(aside).toContainText(code);
      await expect(card.getByRole("button", { name: /复制|收藏/ })).toHaveCount(
        0,
      );
      await expect(card.locator("h2")).toHaveCount(0);
    }
  }
  await input.fill("Corvus macrorhynchos");
  await expect(aside).toContainText("Corvus culminatus");
  await expect(aside).toContainText("Corvus levaillantii");
  await expect(aside).not.toContainText("Corvus philippinus");
  await expect(aside.locator("[lang=en]").first()).toHaveText(
    "Large-billed Crow",
  );
  await input.fill("Corvus corone");
  await expect(aside).toContainText("Corvus cornix");
  await expect(aside.locator("[lang=en]").first()).toHaveText("Carrion Crow");
  await expect(aside.locator("[lang=la]").first()).toBeInViewport();
  await input.fill("Mixornis gularis");
  await expect(aside).toContainText("范围交叠");
  await input.fill("クロジュウイチ");
  await expect(aside).toContainText("目标范围待核");
  await expect(aside).toContainText("Hierococcyx bocki");
  await p.getByText(/搜索范围/).click();
  await p.getByLabel(/严格模式/).check();
  await input.fill("大嘴乌鸦");
  await expect(aside).toContainText("严格模式下等价译名留空");
  await p.getByText("批量查名", { exact: true }).click();
  await p
    .getByLabel("批量原文")
    .fill("大嘴乌鸦\nハシボソガラス\nクロジュウイチ");
  await p.getByText("查询鸟单").click();
  const row = p.locator("tbody tr").first();
  await row.getByText("查看原名与范围").click();
  await expect(row.locator("aside")).toContainText("ハシブトガラス");
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await p.getByText("复制全部 TSV").click();
  const lines = (await p.getByLabel("鸟单 TSV").inputValue()).split("\n");
  expect(lines).toHaveLength(3);
  for (const line of lines)
    expect(line.split("\t").slice(1, 5)).toEqual(["", "", "", ""]);
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(p.viewportSize()!.width);
});
