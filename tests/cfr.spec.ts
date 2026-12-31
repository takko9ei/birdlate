import { test, expect } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const fixture = readFileSync("tests/fixtures/cfr.tsv", "utf8");
const pairs = fixture
  .trimEnd()
  .split("\n")
  .slice(1)
  .map((s) => s.split("\t"));
test("CFR independent pair audit through offline TSV", async ({
  page,
  context,
}, info) => {
  expect(createHash("sha256").update(fixture).digest("hex")).toBe(
    "46de57a09f3e68dad5d8227e44239b00cea35061ea1047c1739f0e39ea608ed0",
  );
  await page.goto("/");
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  const union = new Set<string>();
  const gaps: string[] = [];
  for (const source of ["av", "ioc"]) {
    await page.getByLabel("查询名录").selectOption(source);
    const input = page.getByLabel("批量原文");
    if (!(await input.isVisible()))
      await page.getByText("批量查名", { exact: true }).click();
    const exact: string[] = [];
    for (let i = 0; i < pairs.length; i += 600) {
      const batch = pairs.slice(i, i + 600);
      await input.fill(batch.map((r) => r[2]).join("\n"));
      await page.getByText("查询鸟单").click();
      await page.getByText("复制全部 TSV").click();
      const result = (await page.getByLabel("鸟单 TSV").inputValue())
        .split("\n")
        .map((s) => s.split("\t"));
      expect(result.map((r) => r[0])).toEqual(batch.map((r) => r[2]));
      batch.forEach(([id, , en, la], j) => {
        const r = result[j];
        if (r[3] === en && r[4] === la && r[5].startsWith("精确")) {
          exact.push(id);
          union.add(id);
        } else gaps.push([source, id, en, la, ...r.slice(3, 6)].join("\t"));
      });
    }
    console.log(
      source,
      exact.length,
      createHash("sha256").update(exact.join(",")).digest("hex"),
    );
    expect(createHash("sha256").update(exact.join(",")).digest("hex")).toBe(
      source === "av"
        ? "5ec01a5c7d125891da3afab598db13148aea63ea12719c7f0bcf466dc0720a1a"
        : "4def45fe614187f5a01ccb139f5a3e9c75d39e3810d5303c6a7cda2e8b220698",
    );
    expect.soft(exact.length).toBe(source === "av" ? 885 : 892);
  }
  writeFileSync(info.outputPath("differences.tsv"), gaps.join("\n") + "\n");
  await info.attach("differences.tsv", {
    body: gaps.join("\n"),
    contentType: "text/tab-separated-values",
  });
  expect(union.size).toBe(903);
  expect(pairs.filter((r) => union.has(r[0]) && r[4] !== "-")).toHaveLength(
    116,
  );
  expect(pairs.filter((r) => union.has(r[0]) && r[6] !== "-")).toHaveLength(16);
});
test("historical label collisions never authorize a cross-list answer", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  await page.getByText(/搜索范围/).click();
  await page.getByLabel(/严格模式/).check();
  await page.getByLabel("目标名录").selectOption("ioc");
  const collisions = pairs.filter(
    (r) => r[4] !== "-" && pairs.some((x) => x[3] === r[5] && x[7] === r[2]),
  );
  expect(collisions.map((r) => r[2])).toEqual([
    "Herald Petrel",
    "Snowy Plover",
    "Dusky Thrush",
  ]);
  const card = page.locator("article");
  for (const r of collisions) {
    await page.getByRole("searchbox").fill(r[2]);
    await expect(card.locator("aside")).toContainText(r[3].split(" ")[1]);
    await expect(card.locator("aside")).toContainText("目标范围待核");
    await expect(card.locator("h2")).toHaveCount(0);
    await expect(card.getByRole("button", { name: /复制/ })).toHaveCount(0);
  }
});
