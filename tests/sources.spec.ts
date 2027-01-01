import {
  button,
  closeDesk,
  deskURL,
  listDesk,
  readyPack,
  settingsDesk,
} from "./desk";
import { test, expect } from "@playwright/test";
import { site } from "./local-site";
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
    await expect(p.locator("footer summary")).toContainText(
      /✓ 离线就绪.*dual-4\b/,
      { timeout: 50000 },
    );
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
    await readyPack(p, 4);
    await settingsDesk(p, "数据与离线");
    await button(p, "恢复与回退").click();
    const update = p.getByRole("button", { name: /安装更新/ });
    config.mode = "broken";
    await update.click();
    await expect(p.getByText(/当前包仍可查询/)).toBeVisible({ timeout: 25000 });
    await readyPack(p, 4);
    config.mode = "normal";
    await update.click();
    await readyPack(p, 6);
    await context.setOffline(true);
    await p.close();
    const fresh = await context.newPage();
    await fresh.goto(href);
    await readyPack(fresh, 6);
    await fresh.getByRole("searchbox").fill("鹊鸲");
    await expect(fresh.locator("article h2[lang=ja]")).toHaveText("シキチョウ");
    await button(fresh, "收藏").click();
    await expect(fresh.getByRole("dialog")).toContainText("待复核");
    await expect(fresh.getByRole("dialog")).toContainText("Mallard");
    await fresh.getByLabel("关闭个人记录").click();
    await settingsDesk(fresh, "数据与离线");
    await button(fresh, "恢复与回退").click();
    await fresh.getByRole("button", { name: /回退到 dual-4/ }).click();
    await button(fresh, "确认回退").click();
    await readyPack(fresh, 4);
    await closeDesk(fresh);
    const box = fresh.getByRole("searchbox");
    await box.clear();
    const samples = fresh.locator("article button");
    await expect(samples).toHaveCount(3);
    for (const term of [
      await box.getAttribute("placeholder"),
      ...(await samples.allTextContents()),
    ]) {
      await box.fill(term!);
      await expect(fresh.locator("article h2[lang=la]")).toBeVisible();
      await box.clear();
    }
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
  browserName,
}) => {
  await p.setViewportSize({
    width: browserName === "webkit" ? 390 : 1280,
    height: 844,
  });
  await p.goto(deskURL);
  await readyPack(p, 6);
  await expect(button(p, "AviList v2026")).toBeVisible();
  await button(p, "AviList v2026").click();
  await expect(p.getByLabel("查询名录")).toHaveValue("av");
  await closeDesk(p);
  await context.setOffline(true);
  const input = p.getByRole("searchbox"),
    card = p.locator("article");
  for (const list of ["av", "ioc"]) {
    await listDesk(p, list);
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
  await listDesk(p, "av");
  await input.fill("コサギ");
  await expect(card).toContainText("归入较广范围");
  await expect(card.locator("h2")).toHaveCount(0);
  await input.fill("大山雀");
  await expect(p.locator("[data-candidate]")).toHaveCount(2);
  await expect(card.locator("h2[lang=la]")).toHaveCount(0);
  const queries: string[] = [];
  for (const [zh, ja, en, la] of [
    ["鹊鸲", "シキチョウ", "Oriental Magpie-Robin", "Copsychus saularis"],
    ["苍鹭", "アオサギ", "Grey Heron", "Ardea cinerea"],
    ["家燕", "ツバメ", "Barn Swallow", "Hirundo rustica"],
    ["牛头伯劳", "モズ", "Bull-headed Shrike", "Lanius bucephalus"],
  ]) {
    for (const term of [zh, ja, en, la]) {
      await input.fill(term);
      await expect(card.locator("h2[lang=la]")).toHaveText(la);
      await expect(card.locator("h2[lang=en]")).toHaveText(en);
      await expect(card.locator("h2[lang=ja]")).toHaveText(ja);
      await expect(card.locator("h2[lang=zh]")).toContainText(zh);
      queries.push(term);
    }
  }
  await button(p, "批量").click();
  await p.getByLabel("批量原文").fill(queries.join("\n"));
  await p.getByText("查询鸟单").click();
  for (let i = 0; i < queries.length; i++) {
    const row = p.locator("tbody tr").nth(i);
    await expect(row).toContainText(queries[i - (i % 4) + 3]);
    await expect(row).toContainText(queries[i - (i % 4) + 1]);
  }
  await closeDesk(p);
  await input.fill("Apus affinis");
  await expect(card).toContainText("Apus nipalensis");
  await expect(card.locator("h2")).toHaveCount(0);
  await input.fill("Plumbeous Redstart");
  await expect(p.locator("[data-candidate]").first()).toContainText("漏词建议");
  await expect(card.locator("h2[lang=en]")).toHaveCount(0);
  await input.fill("マガモ");
  await card.getByText("来源信息", { exact: true }).click();
  await expect(card.getByText(/等范围补名/).first()).toBeVisible();
  await settingsDesk(p, "来源、地区与匹配");
  await p.getByLabel(/严格模式/).check();
  await closeDesk(p);
  await expect(card.locator("h2[lang=ja]")).toHaveText("原表缺名");
});
test("private Sparse offline lookup", async ({ page: p, context }) => {
  test.skip(!process.env.PRIVATE_SITE);
  const { url, close } = await site(process.env.PRIVATE_SITE);
  try {
    await p.goto(url);
    await expect(p.locator("footer summary")).toContainText(
      /✓ 离线就绪.*dual-106\b/,
      { timeout: 50000 },
    );
    await context.setOffline(true);
    await p.reload();
    await expect(p.locator("footer summary")).toContainText(
      /✓ 离线就绪.*dual-106\b/,
      { timeout: 50000 },
    );
    await p.getByRole("searchbox").fill("アオサギ");
    await expect(p.locator("article")).toContainText("本地补名");
    await expect(p.locator("h2[lang=la]")).toHaveText("Ardea cinerea");
  } finally {
    close();
  }
});

// Regression only, not independent scientific evidence. Random(1501) shuffled
// the bridge in source order. First five families with both language fields.
test("offline cross-family sample through the default checklist", async ({
  page,
  context,
}) => {
  await page.goto(deskURL);
  await readyPack(page, 6);
  await context.setOffline(true);
  const rows = [
    [
      "灰胁啄花鸟",
      "ノドアカハナドリ",
      "Grey-sided Flowerpecker",
      "Dicaeum celebicum",
    ],
    [
      "乌头薮雀",
      "キバラヤブシトド",
      "Dusky-headed Brushfinch",
      "Atlapetes fuscoolivaceus",
    ],
    [
      "白额澳䳭",
      "カオジロオーストラリアヒタキ",
      "White-fronted Chat",
      "Epthianura albifrons",
    ],
    ["绿梅花雀", "シマキンカ", "Green Avadavat", "Amandava formosa"],
    [
      "白脸海燕",
      "カオジロウミツバメ",
      "White-faced Storm Petrel",
      "Pelagodroma marina",
    ],
  ];
  await button(page, "批量").click();
  await page.getByLabel("批量原文").fill(rows.flat().join("\n"));
  await page.getByText("查询鸟单").click();
  const results = page.locator("tbody tr");
  await expect(results).toHaveCount(rows.length * 4);
  for (const [i, row] of rows.entries()) {
    for (let j = 0; j < 4; j++) {
      for (const term of row)
        await expect(results.nth(i * 4 + j)).toContainText(term);
    }
  }
});
