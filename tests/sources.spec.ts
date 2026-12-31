import { test, expect, type Page } from "@playwright/test";
import { site } from "./local-site";
const ready = (p: Page, v: number) =>
  expect(p.locator("footer summary")).toContainText(
    new RegExp("✓ 离线就绪.*dual-" + v + "\\b"),
    { timeout: 50000 },
  );
test("published package upgrade, bad block, offline rollback", async ({
  page: p,
  context,
}) => {
  test.skip(!process.env.PUBLISHED_SITE || !process.env.CURRENT_SITE);
  test.setTimeout(165000);
  const { config, url, close } = await site(process.env.PUBLISHED_SITE);
  const href = url + "birdlate/";
  try {
    await p.goto(href);
    await ready(p, 2);
    await p.getByRole("searchbox").fill("Mallard");
    await p.getByText("收藏此鸟").click();
    await expect(p.getByText("已收藏 · 取消")).toBeVisible();
    config.root = process.env.CURRENT_SITE!;
    await p.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      const handoff = new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        ),
      );
      await r.update();
      await handoff;
    });
    await p.reload();
    await ready(p, 2);
    await p.locator("footer summary").click();
    const update = p.getByRole("button", { name: /安装更新/ });
    config.mode = "broken";
    await update.click();
    await expect(p.getByText(/当前包仍可查询/)).toBeVisible({ timeout: 25000 });
    await ready(p, 2);
    config.mode = "normal";
    await update.click();
    await ready(p, 4);
    await context.setOffline(true);
    await p.close();
    const fresh = await context.newPage();
    await fresh.goto(href);
    await ready(fresh, 4);
    await fresh.getByText("收藏与历史").click();
    await expect(fresh.getByRole("dialog")).toContainText("待复核");
    await expect(fresh.getByRole("dialog")).toContainText("Mallard");
    await fresh.getByLabel("关闭个人记录").click();
    await fresh.locator("footer summary").click();
    await fresh.getByRole("button", { name: /回退到 dual-2/ }).click();
    await ready(fresh, 2);
    await fresh.getByRole("searchbox").fill("Plumbeous Redstart");
    await expect(fresh.locator("[data-candidate]").first()).toContainText(
      "漏词建议",
    );
  } finally {
    close();
  }
});
test("audited families, unknown scope, omission and strict mode", async ({
  page: p,
  context,
}) => {
  await p.goto(
    process.env.PAGES_TEST ? "http://127.0.0.1:4189/birdlate/" : "/",
  );
  await ready(p, 4);
  await context.setOffline(true);
  const input = p.getByRole("searchbox"),
    card = p.locator("article");
  for (const list of ["av", "ioc"]) {
    await p.getByLabel("查询名录").selectOption(list);
    for (const [zh, ja, en] of [
      ["绿头鸭", "マガモ", "Mallard"],
      ["普通翠鸟", "カワセミ", "Common Kingfisher"],
      ["麻雀", "スズメ", "Eurasian Tree Sparrow"],
    ]) {
      for (const q of [zh, ja, en]) {
        await input.fill(q);
        await expect(card.locator("h2[lang=en]")).toHaveText(en);
        await expect(card.locator("h2[lang=ja]")).toHaveText(ja);
        await expect(card.locator("h2[lang=zh]")).toContainText(zh);
      }
    }
  }
  await p.getByLabel("查询名录").selectOption("av");
  await input.fill("コサギ");
  await expect(card).toContainText("目标范围待核");
  await expect(card.locator("h2")).toHaveCount(0);
  await input.fill("アオサギ");
  await expect(card).toContainText("目标范围待核");
  await expect(card.locator("h2")).toHaveCount(0);
  await input.fill("Apus affinis");
  await expect(card).toContainText("Apus nipalensis");
  await expect(card.locator("h2")).toHaveCount(0);
  await input.fill("Plumbeous Redstart");
  await expect(p.locator("[data-candidate]").first()).toContainText("漏词建议");
  await expect(card.locator("h2[lang=en]")).toHaveCount(0);
  await input.fill("マガモ");
  await expect(card).toContainText("等范围补名");
  await p.getByText(/搜索范围/).click();
  await p.getByLabel(/严格模式/).check();
  await expect(card.locator("h2[lang=ja]")).toHaveText("原表缺名");
});
test("private Sparse offline lookup", async ({ page: p, context }) => {
  test.skip(!process.env.PRIVATE_SITE);
  const { url, close } = await site(process.env.PRIVATE_SITE);
  try {
    await p.goto(url);
    await ready(p, 104);
    await context.setOffline(true);
    await p.reload();
    await ready(p, 104);
    await p.getByRole("searchbox").fill("アオサギ");
    await expect(p.locator("article")).toContainText("本地补名");
    await expect(p.locator("h2[lang=la]")).toHaveText("Ardea cinerea");
  } finally {
    close();
  }
});
