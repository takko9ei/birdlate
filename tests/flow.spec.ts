import { test, expect } from "@playwright/test";
for (const width of [390, 1280]) {
  test("field " + width, async ({ context, page, browserName }) => {
    await page.setViewportSize({ width, height: 900 });
    page.on("pageerror", console.log);
    const t = Date.now();
    await page.goto("/");
    await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
    console.log("first ready ms", Date.now() - t);
    const input = page.getByRole("searchbox");
    const ja = page.locator("article h2[lang=ja]");
    const sent: string[] = [];
    page.on("request", (r) => sent.push(r.url()));
    await input.fill("普通翠鸟");
    await expect(ja).toHaveText("カワセミ");
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: "复制整组" }).click();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        "普通翠鸟 ／ 普通翠鳥\nカワセミ\nCommon Kingfisher\nAlcedo atthis",
      );
      await page.screenshot({ path: "docs/" + width + ".png", fullPage: true });
    }
    await page.getByRole("button", { name: "放大日本語" }).click();
    await expect(page.locator("dialog h1")).toHaveText("カワセミ");
    await page.keyboard.press("Escape");
    for (const s of ["カワセミ", "ｶﾜｾﾐ", "かわせみ"]) {
      await input.fill(s);
      await expect(ja).toHaveText("カワセミ");
    }
    for (const s of ["普通翠", "翠鸟", "翠"]) {
      await input.fill(s);
      await expect(page.locator("[data-candidate]").first()).toContainText(s);
    }
    await page.getByRole("button", { name: "English", exact: true }).click();
    await page.getByRole("button", { name: "学名", exact: true }).click();
    await input.fill("Common Kingfisher");

    await expect(ja).toHaveText("カワセミ");
    expect(sent).toEqual([]);
    await context.setOffline(true);
    await page.close();
    const p = await context.newPage();
    const start = Date.now();
    await p.goto("/");
    await expect(p.getByText(/✓ 离线就绪/)).toBeVisible();
    console.log("offline reopen ms", Date.now() - start);
    await p.getByRole("searchbox").fill("かわせみ");
    await expect(p.locator("article h2")).toHaveCount(2);
    await expect(p.locator("article h2").first()).toHaveText(
      "普通翠鸟 ／ 普通翠鳥",
    );
    for (const w of [360, 390, 768, 1280, 1440]) {
      await p.setViewportSize({ width: w, height: 800 });
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(w);
    }
  });
}
