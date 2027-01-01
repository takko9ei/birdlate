import { expect, test } from "@playwright/test";
import { entryPath, site } from "./local-site";
import { button, deskURL, readyDesk } from "./desk";

for (const width of [390, 1280]) {
  test(`data settings and recovery at ${width}px`, async ({
    page,
    context,
    browserName,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: width === 390 ? "light" : "dark" });
    await page.addInitScript(() => {
      Object.defineProperty(navigator.storage, "persist", {
        value: async () => false,
      });
    });
    const requests: string[] = [];
    context.on("request", (req) => requests.push(req.url()));

    await page.goto(deskURL);
    await readyDesk(page);
    const input = page.getByRole("searchbox");
    await input.fill("マガモ");
    const species = page.locator("article h2[lang=la]");
    await expect(species).toHaveText("Anas platyrhynchos");
    const settings = button(page, "设置");
    await settings.focus();
    await settings.press("Enter");
    await button(page, "数据与离线").press("Enter");
    const panel = page.getByRole("dialog", { name: "数据与离线" });
    const heading = panel.getByRole("heading", { name: "数据与离线" });
    await expect(heading).toBeFocused();
    await expect(panel.locator("[data-offline-status]")).toHaveText(
      "✓ 离线就绪",
    );
    await expect(
      panel.locator("p:visible").filter({ hasText: /dual-|摘要/ }),
    ).toHaveCount(0);
    await expect(panel.getByText(/浏览器可能回收离线数据/)).toBeVisible();
    const update = button(page, "检查数据更新");
    await expect(update).toBeInViewport({ ratio: 1 });
    const updateBox = (await update.boundingBox())!;
    expect(updateBox.height).toBeGreaterThanOrEqual(44);
    console.log(browserName, width, "update button y", updateBox.y);
    await page.screenshot({ path: info.outputPath("settings.png") });
    await expect(panel.getByText(/持久化存储/)).toBeHidden();
    await expect(button(page, "完整校验")).toBeHidden();
    await expect(panel.getByLabel("选择 eBird 工作簿")).toBeHidden();

    const diagnosticsRow = button(page, "版本、覆盖与诊断");
    await diagnosticsRow.press("Enter");
    const diagnostics = page.getByRole("dialog", { name: "版本、覆盖与诊断" });
    await expect(
      diagnostics.getByRole("heading", {
        name: "版本、覆盖与诊断",
        exact: true,
      }),
    ).toBeFocused();
    await expect(panel).toBeHidden();
    await expect(diagnostics.getByText("当前数据包 · dual-6")).toBeVisible();
    await expect(diagnostics.getByText(/摘要 [a-f0-9]{12}/)).toBeVisible();
    await expect(diagnostics.getByText(/持久化存储/)).toContainText("未获准");
    await expect(diagnostics.getByText(/英文和学名 11,172 种/)).toContainText(
      "日文补名",
    );
    await expect(
      diagnostics.getByRole("link", { name: "CC BY-NC 4.0" }),
    ).toBeVisible();
    await page.screenshot({ path: info.outputPath("diagnostics.png") });
    await button(page, "返回数据与离线").press("Enter");
    await expect(diagnosticsRow).toBeFocused();
    await expect(
      panel.getByRole("checkbox", { name: "启动时自动检查更新" }),
    ).not.toBeChecked();
    await button(page, "返回设置").press("Enter");
    await expect(button(page, "数据与离线")).toBeFocused();
    await button(page, "数据与离线").press("Enter");
    await button(page, "恢复与回退").press("Enter");
    const recovery = page.getByRole("dialog", { name: "恢复与回退" });
    await expect(
      recovery.getByRole("heading", { name: "恢复与回退", exact: true }),
    ).toBeFocused();
    await expect(recovery.getByText("重新下载 · 20.76 MB")).toBeVisible();
    await button(page, "完整校验").click();
    await expect(
      recovery.getByText("完整校验通过", { exact: true }),
    ).toBeVisible({
      timeout: 30000,
    });
    await page.screenshot({ path: info.outputPath("recovery.png") });
    await button(page, "返回数据与离线").press("Enter");
    await expect(button(page, "恢复与回退")).toBeFocused();

    const choose = panel.getByLabel("导入本地包");
    await choose.focus();
    await expect(choose).toBeFocused();
    expect((await choose.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const chooser = page.waitForEvent("filechooser");
    await choose.press("Enter");
    await (
      await chooser
    ).setFiles({
      name: "invalid.birdlate",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("not a package"),
    });
    await expect(panel.getByRole("alert")).toContainText("包格式不支持");
    await expect(panel.locator("[data-offline-status]")).toHaveText(
      "✓ 离线就绪",
    );
    expect(requests.filter((u) => u.endsWith("/latest.json"))).toEqual([]);
    await update.click();
    await expect(panel.getByText("同源清单 · dual-6 → dual-7")).toBeVisible();
    await expect(button(page, "确认下载安装")).toBeEnabled();
    expect(requests.filter((u) => u.endsWith(".birdlate"))).toEqual([]);
    await page.screenshot({ path: info.outputPath("update.png") });
    await button(page, "关闭预览").click();
    await expect(update).toBeFocused();

    if (width === 390) await page.setViewportSize({ width, height: 500 });
    const localRow = button(page, "本机中日名称 · 未安装");
    await localRow.press("Enter");
    const local = page.getByRole("dialog", { name: "本机中日名称" });
    await expect(
      local.getByRole("heading", { name: "本机中日名称", exact: true }),
    ).toBeFocused();
    const workBook = local.getByLabel("选择 eBird 工作簿");
    await expect(workBook).toBeVisible();
    expect((await workBook.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(local.getByText(/文件留在本机/)).toBeVisible();
    await expect(local.getByText(/严格模式仅用于检索/)).toBeVisible();
    const localPicker = page.waitForEvent("filechooser");
    await workBook.press("Enter");
    await (await localPicker).setFiles([]);
    await page.screenshot({ path: info.outputPath("local.png") });
    await button(page, "返回数据与离线").press("Enter");
    await expect(localRow).toBeFocused();
    expect(
      await panel.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    ).toBeLessThanOrEqual(1);

    await page.keyboard.press("Escape");
    await expect(settings).toBeFocused();
    await expect(input).toHaveValue("マガモ");
    await context.setOffline(true);
    await page.reload();
    await readyDesk(page);
    await input.fill("マガモ");
    await expect(species).toHaveText("Anas platyrhynchos");
  });
}

for (const timedOut of [false, true]) {
  test(
    timedOut ? "manifest timeout with retry" : "keyboard stop with retry",
    async ({ page }, info) => {
      const { config, url, close } = await site();
      let startFirst!: () => void;
      const started = new Promise<void>((resolve) => (startFirst = resolve));
      let releaseFirst!: () => void;
      const gate = new Promise<void>((resolve) => (releaseFirst = resolve));
      const packages: string[] = [];
      let manifests = 0;
      config.beforeRead = async (path) => {
        if (path.endsWith(".birdlate")) packages.push(path);
        if (path.endsWith("/data/latest.json") && ++manifests === 1) {
          startFirst();
          await gate;
        }
      };
      try {
        await page.goto(new URL(entryPath, url).href);
        await readyDesk(page);
        const input = page.getByRole("searchbox");
        const species = page.locator("article h2[lang=la]");
        await input.fill("マガモ");
        await expect(species).toHaveText("Anas platyrhynchos");
        await button(page, "设置").click();
        await button(page, "数据与离线").click();
        const panel = page.getByRole("dialog", { name: "数据与离线" });
        const update = button(page, "检查数据更新");
        const stop = button(page, "停止读取");
        const confirm = button(page, "确认下载安装");
        if (timedOut) await page.clock.install();
        await update.press("Enter");
        await started;
        await expect(stop).toBeFocused();
        if (timedOut) {
          await page.clock.runFor(15_001);
          await expect(panel.getByRole("alert")).toContainText("检查更新超时");
        } else {
          await stop.press("Enter");
          await expect(panel.getByRole("alert")).toHaveCount(0);
          await expect(
            panel.getByRole("status").filter({ hasText: "已停止检查更新" }),
          ).toBeVisible();
        }
        await expect(update).toBeEnabled();
        await expect(update).toBeFocused();
        await expect(confirm).toHaveCount(0);
        expect(packages).toEqual([]);
        await button(page, "版本、覆盖与诊断").press("Enter");
        await expect(
          page
            .getByRole("dialog", { name: "版本、覆盖与诊断" })
            .getByText("当前数据包 · dual-6"),
        ).toBeVisible();
        await button(page, "返回数据与离线").press("Enter");
        await expect(panel.locator("[data-offline-status]")).toHaveText(
          "✓ 离线就绪",
        );
        await page.screenshot({
          path: info.outputPath(timedOut ? "timeout.png" : "stopped.png"),
        });
        await update.press("Enter");
        await expect(confirm).toBeEnabled();
        releaseFirst();
        await expect(panel.getByText("同源清单 · dual-6 → dual-7")).toHaveCount(
          1,
        );
        expect(manifests).toBe(2);
        expect(packages).toEqual([]);
        await page.keyboard.press("Escape");
        await expect(input).toHaveValue("マガモ");
        await expect(species).toHaveText("Anas platyrhynchos");
      } finally {
        releaseFirst();
        close();
      }
    },
  );
}

test("short settings sheets keep named parents and are usable without persistence support", async ({
  page,
  browserName,
}, info) => {
  await page.setViewportSize({ width: 390, height: 470 });
  await page.emulateMedia({
    colorScheme: browserName === "webkit" ? "light" : "dark",
  });
  await page.addInitScript(() => {
    const estimate = navigator.storage.estimate.bind(navigator.storage);
    Object.defineProperty(navigator, "storage", {
      value: { estimate },
    });
  });
  await page.goto(deskURL);
  expect(await page.evaluate(() => typeof navigator.storage.persist)).toBe(
    "undefined",
  );
  await readyDesk(page);
  const launcher = button(page, "设置");
  await launcher.press("Enter");
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(
    settings.getByRole("heading", { name: "查找与核对" }),
  ).toBeVisible();
  await expect(
    settings.getByRole("heading", { name: "显示与分享" }),
  ).toBeVisible();
  for (const name of [
    "输入与搜索范围",
    "分类体系与名录",
    "来源、地区与匹配",
    "显示语言与顺序",
    "复制与导出",
    "数据与离线",
  ]) {
    const row = settings.getByRole("button", { name, exact: true });
    await row.press("Enter");
    const current = page.getByRole("dialog", { name });
    await expect(
      current.getByRole("heading", { name, exact: true }),
    ).toBeFocused();
    const size = await current.evaluate((el) => ({
      overflow: el.scrollWidth - el.clientWidth,
      height: el.getBoundingClientRect().height,
    }));
    expect(size.overflow).toBeLessThanOrEqual(1);
    expect(size.height).toBeLessThanOrEqual(470);
    const top = current.getByRole("button", { name: "返回设置", exact: true });
    expect((await top.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    if (name === "来源、地区与匹配") {
      const strict = current.getByLabel(/严格模式/);
      const fallback = current.getByLabel(/允许 IOC/);
      await expect(fallback).toBeChecked();
      await strict.check();
      await expect(fallback).toBeDisabled();
      await expect(fallback).not.toBeChecked();
      await strict.uncheck();
      await expect(fallback).toBeChecked();
    }
    if (name === "数据与离线") {
      await expect(current.getByText(/浏览器可能回收离线数据/)).toBeVisible();
      await expect(current.getByRole("alert")).toHaveCount(0);
      await button(page, "版本、覆盖与诊断").press("Enter");
      await expect(
        page.getByRole("dialog").getByText(/持久化存储/),
      ).toContainText("浏览器不支持");
      await button(page, "返回数据与离线").press("Enter");
    }
    await top.press("Enter");
    await expect(row).toBeFocused();
  }
  await page.screenshot({ path: info.outputPath("settings-short.png") });
  await page.keyboard.press("Escape");
  await expect(launcher).toBeFocused();
});
