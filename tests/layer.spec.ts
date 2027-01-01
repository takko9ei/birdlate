import { test, expect } from "@playwright/test";
test("local Sparse import, offline search, replacement, strict and removal", async ({
  page: p,
  context,
  browserName,
}) => {
  test.skip(!process.env.SPARSE_FILE);
  test.setTimeout(155000);
  const url = process.env.PAGES_TEST
    ? "http://127.0.0.1:4189/birdlate/"
    : "http://localhost:4173/";
  await p.setViewportSize({
    width: browserName === "webkit" ? 390 : 1280,
    height: 844,
  });
  await p.goto(url);
  const ready = () =>
    expect(p.locator("footer summary")).toContainText(/离线就绪.*dual-6/, {
      timeout: 50000,
    });
  await ready();
  await context.setOffline(true);
  const requests: string[] = [];
  context.on(
    "request",
    (r) =>
      !(
        r.method() === "GET" &&
        r.url().startsWith("blob:" + new URL(url).origin + "/")
      ) && requests.push(r.method()),
  );
  await p.getByText(/本机中日名称 · 未安装/).click();
  const choose = p.getByLabel("选择 eBird 工作簿");
  const consent = p.getByLabel("我有权在本机使用此文件");
  const load = async (replace = false) => {
    await choose.setInputFiles(process.env.SPARSE_FILE!);
    const ok = p.getByText(replace ? "确认替换名称" : "确认导入名称", {
      exact: true,
    });
    await expect(ok).toBeDisabled();
    await consent.check();
    const t = Date.now();
    await ok.click();
    await expect(p.getByText("本地名称已导入", { exact: true })).toBeVisible({
      timeout: 45000,
    });
    console.log(browserName, "import ms", Date.now() - t);
    await ready();
  };
  await load();
  expect(requests).toEqual([]);
  const box = p.getByRole("searchbox");
  await box.fill("アオサギ");
  await expect(p.locator("article h2[lang=la]")).toHaveText("Ardea cinerea");
  await p.getByRole("button", { name: "收藏此鸟", exact: true }).click();
  await expect(p.getByText("已收藏 · 取消")).toBeVisible();
  await choose.setInputFiles({
    name: "invalid.xlsx",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("bad"),
  });
  await consent.check();
  await p.getByText("确认替换名称").click();
  await expect(p.getByText(/文件大小或摘要不符/)).toBeVisible();
  await expect(p.locator("article h2[lang=la]")).toHaveText("Ardea cinerea");
  await load(true);
  await p.close();
  const q = await context.newPage();
  await q.goto(url);
  await expect(q.getByText(/本机中日名称 · 已安装/)).toBeVisible({
    timeout: 20000,
  });
  await q.getByRole("searchbox").fill("苍鹭");
  await expect(q.locator("article h2[lang=la]")).toHaveText("Ardea cinerea");
  await q.getByText("批量查名", { exact: true }).click();
  await q.getByLabel("批量原文").fill("アオサギ\n苍鹭\nArdea cinerea");
  await q.getByText("查询鸟单").click();
  await expect(
    q.locator("tbody tr").filter({ hasText: "本地 Sparse 补名" }),
  ).toHaveCount(3);
  await q.getByText(/搜索范围/).click();
  await q.getByLabel(/严格模式/).check();
  await expect(q.locator("article h2[lang=ja]")).toHaveText("原表缺名");
  await q.getByLabel(/严格模式/).uncheck();
  await q.getByText(/本机中日名称 · 已安装/).click();
  await q.getByText("移除本机名称").click();
  await q.getByText("确认移除名称").click();
  await expect(q.getByText("本地名称已移除")).toBeVisible();
  await expect(q.locator("article")).toContainText("等范围补名");
  await q.getByText("收藏与历史").click();
  await expect(q.getByRole("dialog")).toContainText("待复核");
});
