import { expect, type Page } from "@playwright/test";
export const deskURL = process.env.BIRDLATE_TEST_URL || "/";
export const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
export async function readyDesk(p: Page, timeout = 60000) {
  await expect(p.locator("[data-offline-status]")).toContainText("✓ 离线就绪", {
    timeout,
  });
}
export async function closeDesk(p: Page) {
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "关闭", exact: true })
    .click();
}
export async function listDesk(p: Page, source: string, target?: string) {
  if (await p.getByRole("dialog").count()) await closeDesk(p);
  await p
    .locator("header")
    .getByRole("button", { name: /AviList|IOC/ })
    .click();
  await p.getByLabel("查询名录").selectOption(source);
  if (target) await p.getByLabel("目标名录").selectOption(target);
  await closeDesk(p);
}
export async function settingsDesk(p: Page, name: string) {
  await button(p, "设置").click();
  await p
    .getByRole("dialog", { name: "设置" })
    .getByRole("button", { name, exact: true })
    .click();
}

export async function readyPack(p: Page, version: number, timeout = 60000) {
  await readyDesk(p, timeout);
  await expect(
    p.getByText("当前数据包 · dual-" + version, { exact: true }),
  ).toBeAttached({ timeout });
}
