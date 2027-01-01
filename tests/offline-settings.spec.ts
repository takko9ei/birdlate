import { expect, test } from "@playwright/test";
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
    await expect(panel.getByText("当前数据包 · dual-6")).toBeVisible();
    const update = button(page, "检查数据更新");
    await expect(update).toBeInViewport({ ratio: 1 });
    const updateBox = (await update.boundingBox())!;
    expect(updateBox.height).toBeGreaterThanOrEqual(44);
    console.log(browserName, width, "update button y", updateBox.y);
    await page.screenshot({ path: info.outputPath("settings.png") });
    await expect(panel.getByText(/持久化存储/)).toBeHidden();
    await expect(button(page, "完整校验")).toBeHidden();
    await expect(panel.getByLabel("选择 eBird 工作簿")).toBeHidden();

    await panel.getByText("版本、覆盖与诊断", { exact: true }).press("Enter");
    await expect(panel.getByText(/持久化存储/)).toContainText("未获准");
    await expect(panel.getByText(/英文和学名 11,172 种/)).toContainText(
      "日文补名",
    );
    await expect(
      panel.getByRole("link", { name: "CC BY-NC 4.0" }),
    ).toBeVisible();
    await panel.getByText("版本、覆盖与诊断", { exact: true }).press("Enter");
    await panel.getByText("恢复与回退", { exact: true }).press("Enter");
    await expect(panel.getByText("重新下载 · 20.76 MB")).toBeVisible();
    await button(page, "完整校验").click();
    await expect(
      panel.getByText("完整校验通过", { exact: true }),
    ).toBeVisible({ timeout: 30000 });
    await panel.getByText("恢复与回退", { exact: true }).press("Enter");

    const choose = panel.getByLabel("导入本地包");
    await choose.setInputFiles({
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

    await panel
      .getByText("本机中日名称 · 未安装", { exact: true })
      .press("Enter");
    await expect(panel.getByLabel("选择 eBird 工作簿")).toBeVisible();
    await expect(panel.getByText(/文件留在本机/)).toBeVisible();
    await expect(panel.getByText(/严格模式只用于检索/)).toBeVisible();
    await panel
      .getByText("本机中日名称 · 未安装", { exact: true })
      .press("Enter");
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
