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
    if (source === "av")
      await page.getByText("批量查名", { exact: true }).click();
    await expect(input).toBeVisible();
    const exact: string[] = [];
    for (let i = 0; i < pairs.length; i += 600) {
      const batch = pairs.slice(i, i + 600);
      if (i > 0) await page.getByText("编辑原文", { exact: true }).click();
      await input.fill(batch.map((r) => r[2]).join("\n"));
      await page.getByText("查询鸟单").click();
      await page.getByText("复制全部 TSV").click();
      const result = (await page.getByLabel("鸟单 TSV").inputValue())
        .split("\n")
        .map((s) => s.split("\t"));
      expect(result.map((r) => r[0])).toEqual(batch.map((r) => r[2]));
      batch.forEach(([id, , en, la], j) => {
        const r = result[j];
        // A matching source spelling alone cannot resolve the 2026-067 split.
        if (en === "Willet" && source === "ioc") {
          expect(r.slice(1, 5)).toEqual(["", "", "", ""]);
          expect(r[5]).toBe("范围变化 · 待核");
        }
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
        : "4f87a8e42d4c8cc9b3ab9040ddc7b1c99062ef3ee1c0b23feabcbe03738fa171",
    );
    expect.soft(exact.length).toBe(source === "av" ? 885 : 891);
  }
  writeFileSync(info.outputPath("differences.tsv"), gaps.join("\n") + "\n");
  await info.attach("differences.tsv", {
    body: gaps.join("\n"),
    contentType: "text/tab-separated-values",
  });
  expect(union.size).toBe(902);
  expect(union.has("1064")).toBe(false);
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
    await expect(card.locator("aside")).toContainText("已核等范围");
    await expect(card.locator("h2[lang=la]")).toContainText(r[3].split(" ")[1]);
  }
});
