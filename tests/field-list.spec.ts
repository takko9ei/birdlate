import { test, expect } from "@playwright/test";
import { button, deskURL, readyDesk, listDesk } from "./desk";
test("private field copy fallback and mixed 1000-row TSV", async ({
  page,
  context,
}) => {
  await page.goto(deskURL);
  await readyDesk(page);
  await listDesk(page, "ioc");
  const sent: string[] = [];
  context.on("request", (r) => sent.push(r.method() + " " + r.url()));
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.getByRole("searchbox").fill("红胁蓝尾鸲");
  await button(page, "ルリビタキ").click();
  await expect(page.getByLabel("手动复制名称")).toHaveValue("ルリビタキ");
  await page.getByText("收藏此鸟", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "收藏此鸟", exact: true, pressed: true }),
  ).toBeVisible();
  await button(page, "记录").click();
  await expect(page.getByRole("dialog")).toContainText("红胁蓝尾鸲");
  await page.keyboard.press("Escape");
  await button(page, "批量").click();
  const pattern = [
    "红胁蓝尾鸲",
    "小雨燕",
    "",
    "Not a bird xyz",
    "ルリビタキ",
    "红胁蓝尾鸲",
    "Tarsiger cyanurus",
    "Red-flanked Bluetail",
  ];
  const raw = Array.from(
    { length: 1000 },
    (_, i) => pattern[i % pattern.length],
  );
  await page.getByLabel("批量原文").fill(raw.join("\n"));
  await page.getByText("查询鸟单").click();
  const issues = page.getByText(/只看异常/);
  await expect(issues).toContainText("375", { timeout: 20000 });
  await issues.click();
  const candidates = page
    .locator("tbody tr")
    .first()
    .locator("details")
    .first();
  await candidates.getByText("候选 2 · 核对", { exact: true }).click();
  const choose = candidates.getByRole("button", { name: /选此记录/ }).first();
  await choose.click();
  // A resolved row leaves the issues filter. Reopen it by original row number
  // to check the selected candidate before restoring the filtered export path.
  await issues.click();
  const corrected = page.locator("tbody tr").nth(1);
  const revisedDisclosure = corrected.getByText("候选 2 · 核对", {
    exact: true,
  });
  if (
    !(await revisedDisclosure.evaluate(
      (el) => (el.parentElement as HTMLDetailsElement).open,
    ))
  )
    await revisedDisclosure.click();
  await expect(corrected).toContainText("范围变化 · 待核");
  await expect(
    corrected.getByRole("button", { name: /选此记录/, pressed: true }),
  ).toHaveCount(1);
  await page.getByText("撤销", { exact: true }).click();
  await issues.click();
  await expect(issues).toContainText("375");
  await page.getByText("复制全部 TSV").click();
  const lines = (await page.getByLabel("鸟单 TSV").inputValue())
    .split("\n")
    .map((s) => s.split("\t"));
  expect(lines.map((r) => r[0])).toEqual(raw);
  const states = [
    "精确",
    "待选择",
    "空行",
    "无精确匹配",
    "精确",
    "精确",
    "精确",
    "精确",
  ];
  expect(lines.map((r) => r[5])).toEqual(raw.map((_, i) => states[i % 8]));
  expect(
    lines
      .filter((r) => r[5] !== "精确")
      .every((r) => r.slice(1, 5).every((v) => v === "")),
  ).toBe(true);
  expect(sent).toEqual([]);
});
