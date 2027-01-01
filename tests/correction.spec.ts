import { test, expect } from "@playwright/test";
test("offline short screen corrections retain source, filter and single lookup", async ({
  page: p,
  context,
}, info) => {
  test.setTimeout(120000);
  await p.setViewportSize({ width: 390, height: 420 });
  await p.goto(process.env.BIRDLATE_TEST_URL || "/");
  await expect(p.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  const btn = (name: string) => p.getByRole("button", { name, exact: true });
  await p.getByRole("searchbox").fill("マガモ");
  const single = p.locator("article h2[lang=ja]");
  await expect(single).toHaveText("マガモ");
  const open = p.getByText("批量查名", { exact: true });
  await open.click();
  const raw =
    "Mallard\nxyz-no-match\n小雨燕\n\nMallard\nPrigogine's Double-collared Sunbird";
  const source = p.getByLabel("批量原文");
  await source.fill(raw);
  await btn("查询鸟单").click();
  const filter = p.getByText(/只看异常/);
  await filter.click();
  const edit = btn("校正 2");
  await expect(edit).toBeInViewport({ ratio: 1 });
  const box = (await edit.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await expect(
    p.locator("tbody tr").first().locator("td[lang]:visible"),
  ).toHaveCount(0);
  await edit.click();
  const input = p.getByLabel("第 2 行改查");
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(edit).toBeFocused();
  await edit.click();
  await input.fill("マガモ");
  await p.screenshot({ path: info.outputPath("edit.png") });
  await input.press("Enter");
  await expect(p.getByText(/第 2 行已匹配/)).toBeVisible();
  await expect(filter).toBeFocused();
  await expect(edit).toHaveCount(0);
  await p.getByText("返回单查").click();
  await expect(single).toHaveText("マガモ");
  await open.click();
  await expect(filter).toHaveAttribute("aria-pressed", "true");
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await btn("复制全部 TSV").click();
  const rows = (await p.getByLabel("鸟单 TSV").inputValue())
    .split(/\r?\n/)
    .map((r) => r.split("\t"));
  expect(rows.map((r) => r[0])).toEqual(raw.split("\n"));
  expect(rows[1]).toContain("Mallard");
  await btn("撤销").click();
  await expect(edit).toBeVisible();
  const details = p.getByText("核对候选出处", { exact: true }).first();
  await details.click();
  await expect(details.locator("..")).toContainText("Apus");
  await p.setViewportSize({ width: 360, height: 844 });
  await p.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await edit.click();
  await expect(input).toBeFocused();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await input.press("Escape");
  await btn("编辑原文").click();
  await expect(source).toHaveValue(raw);
});
