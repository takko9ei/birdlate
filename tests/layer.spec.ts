import { test, expect as baseExpect } from "@playwright/test";
import { button, closeDesk, deskURL, readyDesk, settingsDesk } from "./desk";
const expect = baseExpect.configure({ timeout: 25000 });
test("local Sparse import, offline search, replacement, strict and removal", async ({
  page: p,
  context,
  browserName,
}) => {
  test.skip(!process.env.SPARSE_FILE);
  test.setTimeout(220000);
  const url = deskURL;
  const replacement = process.env.SPARSE_REPLACEMENT;
  await p.setViewportSize({
    width: browserName === "webkit" ? 390 : 1280,
    height: 844,
  });
  await p.goto(url);
  const ready = async () => {
    await readyDesk(p);
    await expect(
      p.getByText("当前数据包 · dual-6", { exact: true }),
    ).toBeAttached();
  };
  await ready();
  await context.setOffline(true);
  const requests: string[] = [];
  context.on(
    "request",
    (r) =>
      !(
        r.method() === "GET" &&
        r.url().startsWith("blob:" + new URL(p.url()).origin + "/")
      ) && requests.push(r.method()),
  );
  await settingsDesk(p, "数据与离线");
  await button(p, "本机中日名称 · 未安装").click();
  const choose = p.getByLabel("选择 eBird 工作簿");
  const consent = p.getByLabel("我有权在本机使用此文件");
  const load = async (replace = false) => {
    await choose.setInputFiles(
      (replace && replacement) || process.env.SPARSE_FILE!,
    );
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
  await choose.setInputFiles(process.env.SPARSE_FILE!);
  await button(p, "取消选择").press("Enter");
  await expect(choose).toBeFocused();
  await expect(button(p, "确认导入名称")).toHaveCount(0);
  await load();
  expect(requests).toEqual([]);
  await closeDesk(p);
  const box = p.getByRole("searchbox");
  await box.fill("アオサギ");
  await expect(p.locator("article h2[lang=la]")).toHaveText("Ardea cinerea");
  await p.getByRole("button", { name: "收藏此鸟", exact: true }).click();
  await expect(
    p.getByRole("button", { name: "收藏此鸟", exact: true, pressed: true }),
  ).toBeVisible();
  if (replacement) {
    await box.fill("試験サギ甲");
    await expect(p.locator("article h2[lang=ja]")).toHaveText("試験サギ甲");
  }
  await settingsDesk(p, "数据与离线");
  await button(p, "本机中日名称 · 已安装").click();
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
  expect(requests).toEqual([]);
  await closeDesk(p);
  if (replacement) {
    await box.fill("試験サギ乙");
    await expect(p.locator("article h2[lang=ja]")).toHaveText("試験サギ乙");
    await box.fill("試験サギ甲");
    await expect(p.getByText(/当前名称包暂无匹配/)).toBeVisible();
  }
  await p.close();
  const q = await context.newPage();
  await q.goto(url);
  await settingsDesk(q, "数据与离线");
  await expect(q.getByText(/本机中日名称 · 已安装/)).toBeVisible({
    timeout: 20000,
  });
  await closeDesk(q);
  await q.getByRole("searchbox").fill("苍鹭");
  await expect(q.locator("article h2[lang=la]")).toHaveText("Ardea cinerea");
  await button(q, "批量").click();
  await q
    .getByLabel("批量原文")
    .fill((replacement ? "試験サギ乙" : "アオサギ") + "\n苍鹭\nArdea cinerea");
  await q.getByText("查询鸟单").click();
  await expect(
    q.locator("tbody tr").filter({ hasText: "本地 Sparse 补名" }),
  ).toHaveCount(3);
  await closeDesk(q);
  await settingsDesk(q, "来源、地区与匹配");
  await q.getByLabel(/严格模式/).check();
  await expect(q.locator("article h2[lang=ja]")).toHaveText("原表缺名");
  await q.getByLabel(/严格模式/).uncheck();
  await closeDesk(q);
  await settingsDesk(q, "数据与离线");
  await button(q, "本机中日名称 · 已安装").click();
  const remove = button(q, "移除本机名称");
  const cancel = button(q, "取消移除");
  await remove.click();
  await expect(cancel).toBeFocused();
  await expect(q.getByText(/个人快照会保留/)).toBeVisible();
  await cancel.press("Enter");
  await expect(remove).toBeFocused();
  await remove.click();
  await button(q, "确认移除名称").click();
  await expect(q.getByText("本地名称已移除")).toBeVisible();
  await closeDesk(q);
  await q.getByText("来源信息", { exact: true }).click();
  await expect(q.locator("article")).toContainText("等范围补名");
  await button(q, "收藏").click();
  await expect(q.getByRole("dialog")).toContainText("待复核");
});
