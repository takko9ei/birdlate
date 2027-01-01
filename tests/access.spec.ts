import { button, deskURL, readyDesk, settingsDesk } from "./desk";
import { test, expect } from "@playwright/test";
test("field reflow, accessible controls and keyboard return", async ({
  page: p,
  context,
  browserName,
}, info) => {
  test.setTimeout(120000);
  const chromium = browserName === "chromium";
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(deskURL);
  await readyDesk(p);
  await context.setOffline(true);
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const audit = async (name: string) => {
    const violations = await p.evaluate(async () => {
      const results = await (window as any).axe.run({
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
      });
      return results.violations.map((v: any) => [
        v.id,
        v.nodes.slice(0, 4).map((n: any) => n.target),
      ]);
    });
    expect.soft(violations, name).toEqual([]);
  };
  const layout = async () => {
    const issues = await p.evaluate(() => {
      const out: string[] = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push("page");
      for (const el of document.querySelectorAll<HTMLElement>(
        "button,summary,input:not([type=checkbox]),select,textarea,a[href],label:has(input[type=checkbox])",
      )) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (el.closest("details:not([open])") && !el.matches("summary"))
          continue;
        if (
          r.width < 43.99 ||
          r.height < 43.99 ||
          r.left < -1 ||
          r.right > innerWidth + 1
        )
          out.push(
            (el.getAttribute("aria-label") || el.innerText || el.tagName).slice(
              0,
              18,
            ) +
              ":" +
              [r.left, r.width, r.height].map(Math.round),
          );
      }
      return out;
    });
    expect.soft(issues).toEqual([]);
  };
  const input = p.getByRole("searchbox");
  await p.keyboard.press("Control+k");
  await expect(input).toBeFocused();
  await input.fill("かわびたき");
  const zoom = p.getByRole("button", { name: "放大日本語" });
  await expect(zoom).toBeVisible();
  await audit("single");
  for (const width of [360, 390, 768, 1280, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    await layout();
    if (chromium)
      await p.screenshot({
        path: info.outputPath("field-" + width + ".png"),
        fullPage: true,
      });
    expect
      .soft(await zoom.evaluate((el) => el.getBoundingClientRect().bottom))
      .toBeLessThanOrEqual(700);
    await p.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    await layout();
    if (chromium && width === 360)
      await p.screenshot({
        path: info.outputPath("large-360.png"),
        fullPage: true,
      });
    await p.evaluate(() => (document.documentElement.style.fontSize = ""));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await settingsDesk(p, "分类体系与名录");
  await layout();
  await p.getByLabel("目标名录").focus();
  await p.keyboard.press("Tab");
  await p.keyboard.press("Escape");
  await expect(p.getByLabel("目标名录")).toBeHidden();
  await expect(button(p, "设置")).toBeFocused();
  await settingsDesk(p, "来源、地区与匹配");
  await p.getByLabel(/严格模式/).focus();
  await p.keyboard.press("Escape");
  await expect(p.getByLabel(/严格模式/)).toBeHidden();
  await expect(button(p, "设置")).toBeFocused();
  await zoom.click();
  const d = p.getByRole("dialog", { name: "大字交流" });
  await expect(d.locator("h1")).toHaveText("カワビタキ");
  await audit("zoom");
  await p.keyboard.press("ArrowRight");
  await expect(d.locator("h1")).toHaveText("Plumbeous Water Redstart");
  await p.keyboard.press("Escape");
  await expect(zoom).toBeFocused();
  await input.fill("鸲");
  const choice = p.locator("[data-candidate]").first();
  await expect(choice).toBeVisible();
  await input.press("ArrowDown");
  await expect(choice).toBeFocused();
  await p.keyboard.press("Enter");
  await expect(p.locator("article")).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(choice).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(input).toBeFocused();
  await input.fill("红尾水鸲");
  await expect(zoom).toBeVisible();
  await button(p, "批量").click();
  await p.getByLabel("批量原文").fill("かわびたき\nMallard\n未知");
  await p.getByText("查询鸟单").click();
  await expect(p.locator("tbody tr")).toHaveCount(3);
  await layout();
  await audit("batch");
  await p.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await layout();
});
