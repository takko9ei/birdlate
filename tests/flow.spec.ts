import { test, expect } from "@playwright/test";
for (const width of [390, 1280]) {
  test("field " + width, async ({ context, page, browserName }) => {
    await page.setViewportSize({ width, height: 900 });
    page.on("pageerror", console.log);
    const t = Date.now();
    await page.goto("/");
    await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 12000 });
    console.log("first ready ms", Date.now() - t);
    const input = page.getByRole("searchbox");
    const ja = page.locator("article h2[lang=ja]");
    const sent: string[] = [];
    page.on("request", (r) => sent.push(r.url()));
    await input.fill("红尾水鸲");
    await expect(ja).toHaveText("カワビタキ");
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: "复制整组" }).click();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        "红尾水鸲\nカワビタキ\nPlumbeous Water Redstart\nPhoenicurus fuliginosus",
      );
      await page.screenshot({ path: "docs/" + width + ".png", fullPage: true });
    }
    await page.getByRole("button", { name: "放大日本語" }).click();
    await expect(page.locator("dialog h1")).toHaveText("カワビタキ");
    await page.keyboard.press("Escape");
    for (const s of ["カワビタキ", "ｶﾜﾋﾞﾀｷ", "かわびたき"]) {
      await input.fill(s);
      await expect(ja).toHaveText("カワビタキ");
    }
    for (const s of ["红尾", "水鸲", "鸲"]) {
      await input.fill(s);
      await expect(page.locator("[data-candidate]").first()).toContainText(
        "红尾水鸲",
      );
    }
    await page.getByRole("button", { name: "English", exact: true }).click();
    await page.getByRole("button", { name: "学名", exact: true }).click();
    await input.fill("Plumbeous Redstart");
    await expect(page.getByText(/英文旧名命中/)).toBeVisible();
    await expect(ja).toHaveText("カワビタキ");
    expect(sent).toEqual([]);
    await context.setOffline(true);
    await page.close();
    const p = await context.newPage();
    const start = Date.now();
    await p.goto("/");
    await expect(p.getByText(/✓ 离线就绪/)).toBeVisible();
    console.log("offline reopen ms", Date.now() - start);
    await p.getByRole("searchbox").fill("かわびたき");
    await expect(p.locator("article h2")).toHaveCount(2);
    await expect(p.locator("article h2").first()).toHaveText("红尾水鸲");
    for (const w of [360, 390, 768, 1280, 1440]) {
      await p.setViewportSize({ width: w, height: 800 });
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(w);
    }
  });
}
