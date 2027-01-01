import { button, closeDesk, readyDesk, readyPack, settingsDesk } from "./desk";
import { test, expect } from "@playwright/test";
import { site } from "./local-site";
import { resolve } from "node:path";
const currentRoot = () =>
  resolve(process.env.NEXT_ROOT_DIST ?? process.env.SITE_DIR ?? "apps/web/dist");
test("0.4 real offline install, 0.7 upgrade and disconnected rollback", async ({
  context,
  page,
}) => {
  test.skip(
    !process.env.LEGACY_DIST,
    "Set LEGACY_DIST to the verified 0.4 dist directory",
  );
  test.setTimeout(150000);
  const { config, url, close } = await site(process.env.LEGACY_DIST!);
  try {
    await page.goto(url);
    await expect(page.getByText(/✓ 离线就绪.*dual-1/)).toBeVisible({
      timeout: 60000,
    });
    await page.getByLabel("查询名录").selectOption("ioc");
    await page.getByRole("searchbox").fill("红胁蓝尾鸲");
    await expect(page.locator("h2[lang=ja]")).toHaveText("ルリビタキ");

    // Leave another legacy tab open. A waiting-only worker would deadlock here.
    const old = await context.newPage();
    await old.goto(url);
    await old.getByRole("searchbox").fill("未完成的输入");
    config.root = currentRoot();
    const entry = await page.locator("script[type=module]").getAttribute("src");
    await page.evaluate(async (early) => {
      const r = await navigator.serviceWorker.ready;
      const changed = new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        ),
      );
      await r.update();
      const installing = r.installing;
      if (early) {
        if (installing?.state === "installing")
          await new Promise<void>((resolve) =>
            installing.addEventListener("statechange", () => resolve(), {
              once: true,
            }),
          );
      } else await changed;
    }, !!process.env.EARLY_CLOSE);
    await page.close();
    const p = await context.newPage();
    await p.goto(url);
    await expect(p.locator("script[type=module]")).not.toHaveAttribute(
      "src",
      entry!,
    );
    await expect(old.getByRole("searchbox")).toHaveValue("未完成的输入");
    await old.close();
    await readyPack(p, 1, 15000);
    await button(p, "IOC 15.1").click();
    await expect(p.getByLabel("查询名录")).toHaveValue("ioc");
    await closeDesk(p);
    await p.getByRole("searchbox").fill("红胁蓝尾鸲");
    await expect(
      p.getByRole("button", { name: "收藏此鸟", exact: true }),
    ).toBeEnabled({ timeout: 10000 });
    await p.getByRole("button", { name: "收藏此鸟", exact: true }).click();
    await expect(
      p.getByRole("button", { name: "收藏此鸟", exact: true, pressed: true }),
    ).toBeVisible();
    await settingsDesk(p, "数据与离线");
    await button(p, "恢复与回退").click();
    await p.getByRole("button", { name: /安装更新/ }).click();
    await readyPack(p, 6, 30000);
    await expect(p.getByRole("button", { name: /回退到 dual-1/ })).toBeVisible({
      timeout: 15000,
    });
    await closeDesk(p);
    await button(p, "收藏").click();
    await expect(p.getByRole("dialog")).toContainText("待复核");
    await expect(p.getByText("按原输入重查")).toHaveCount(0);
    await p.getByLabel("关闭个人记录").click();
    await context.setOffline(true);
    await settingsDesk(p, "数据与离线");
    await button(p, "恢复与回退").click();
    await p.getByRole("button", { name: /回退到 dual-1/ }).click();
    await button(p, "确认回退").click();
    await readyPack(p, 1, 30000);
    await p.reload();
    await readyPack(p, 1, 15000);
    await button(p, "收藏").click();
    await expect(p.getByRole("dialog")).toContainText("保存时快照");
    await p.getByLabel("关闭个人记录").click();
    await p.getByRole("searchbox").fill("ルリビタキ");
    await expect(p.locator("article h2[lang=la]")).toHaveText(
      "Tarsiger cyanurus",
    );
  } finally {
    close();
  }
});

test("0.6 favorite survives offline shell handoff", async ({
  page,
  context,
}) => {
  test.skip(!process.env.PERSONAL_DIST, "Provide original 0.6 dist");
  const { config, url, close } = await site(process.env.PERSONAL_DIST!);
  try {
    await page.goto(url);
    await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
    await page.getByRole("searchbox").fill("红尾水鸲");
    await page.getByRole("button", { name: "收藏此鸟", exact: true }).click();
    await expect(page.getByText("已收藏 · 取消")).toBeVisible();
    config.root = currentRoot();
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const changed = new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        ),
      );
      await reg.update();
      await changed;
    });
    await context.setOffline(true);
    await page.close();
    const fresh = await context.newPage();
    await fresh.goto(url);
    await expect(button(fresh, "批量")).toBeVisible();
    await readyDesk(fresh, 15000);
    await button(fresh, "收藏").click();
    await expect(fresh.getByRole("dialog")).toContainText("保存时快照");
    await fresh.getByText("按原输入重查").click();
    await expect(fresh.locator("article h2[lang=ja]")).toHaveText("カワビタキ");
  } finally {
    close();
  }
});
