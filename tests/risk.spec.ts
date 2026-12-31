import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const fixture = readFileSync("tests/fixtures/risk.tsv", "utf8");
const rows = fixture
  .trimEnd()
  .split("\n")
  .slice(1)
  .map((s) => s.split("\t"));
test("independent rank, hybrid and historical label risks offline", async ({
  page,
  context,
}) => {
  expect(createHash("sha256").update(fixture).digest("hex")).toBe(
    "79df2367706f674e10c3415b0aee07b05b1f48437bbe97f0d00d0667a3a683ba",
  );
  const rank = rows.filter((r) => r[0] !== "collision"),
    collision = rows.filter((r) => r[0] === "collision");
  expect(new Set(rank.map((r) => r[3])).size).toBe(92);
  expect(collision).toHaveLength(8);
  await page.goto("/");
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.getByText(/搜索范围/).click();
  const options = page
    .locator("details")
    .filter({ has: page.getByText("搜索所有语言", { exact: true }) });
  for (const name of ["中文", "日本語", "English"])
    await options.getByRole("checkbox", { name, exact: true }).uncheck();
  await page.getByLabel(/严格模式/).check();
  const box = page.getByRole("searchbox"),
    card = page.locator("article");
  const names = rank.map((r) => r[3]);
  const pairs = collision.flatMap((r) => [r[3], r[5]]);
  for (const list of ["av", "ioc"]) {
    await page.getByLabel("查询名录").selectOption(list);
    for (const [name, label] of [
      [names[0], "疑似亚种三名法"],
      [rank.find((r) => r[0] === "hybrid")![3], "疑似杂交组合"],
    ]) {
      await box.fill(name);
      await expect(card.locator("h2")).toHaveText(label);
      await expect(card.getByRole("button", { name: /复制/ })).toHaveCount(0);
    }
    const input = page.getByLabel("批量原文");
    if (!(await input.isVisible()))
      await page.getByText("批量查名", { exact: true }).click();
    const raw = [...names, ...pairs];
    await input.fill(raw.join("\n"));
    await page.getByText("查询鸟单").click();
    await page.getByText("复制全部 TSV").click();
    const result = (await page.getByLabel("鸟单 TSV").inputValue())
      .split("\n")
      .map((s) => s.split("\t"));
    expect(result.map((r) => r[0])).toEqual(raw);
    for (const [i, r] of rank.entries()) {
      expect(result[i].slice(1, 5), r[3]).toEqual(["", "", "", ""]);
      expect(result[i][5]).toBe(
        (r[0] === "hybrid" ? "疑似杂交组合" : "疑似亚种三名法") +
          " · 仅收录种级，待核",
      );
    }
    const actual = result.slice(rank.length);
    expect(actual.map((r) => r[4])).toEqual(pairs);
    for (let i = 0; i < actual.length; i += 2) {
      expect(actual[i][3]).toBeTruthy();
      expect(actual[i + 1][3]).toBeTruthy();
      expect(actual[i][3]).not.toBe(actual[i + 1][3]);
    }
  }
  await page.getByLabel("查询名录").selectOption("av");
  await page.getByLabel("目标名录").selectOption("ioc");
  for (const name of pairs) {
    await box.fill(name);
    await expect(card.locator("aside")).toContainText(name);
    await expect(card.locator("aside")).toContainText("目标范围待核");
    await expect(card.locator("h2")).toHaveCount(0);
    await expect(card.getByRole("button", { name: /复制/ })).toHaveCount(0);
  }
});
