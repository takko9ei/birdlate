import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { site } from "./local-site";
import { resolve } from "node:path";
import { readyPack, button } from "./desk";

function installedGeneration(page: Page) {
  return page.evaluate(
    () =>
      new Promise<string | undefined>((resolve, reject) => {
        const open = indexedDB.open("BirdLate-pack-v4");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const q = db.transaction("slots").objectStore("slots").get("active");
          q.onerror = () => reject(q.error);
          q.onsuccess = () => resolve(q.result?.active?.id);
          db.close();
        };
      }),
  );
}

async function reopenAfterShellChange(
  page: Page,
  context: BrowserContext,
  address: string,
) {
  await page.evaluate(async () => {
    const sw = await navigator.serviceWorker.ready;
    const controlled = new Promise<void>((ok) =>
      navigator.serviceWorker.addEventListener("controllerchange", () => ok(), {
        once: true,
      }),
    );
    await sw.update();
    await controlled;
  });
  await context.setOffline(true);
  await page.close();
  const next = await context.newPage();
  await next.goto(address);
  return next;
}

test("published lookup to new field desk keeps the installed pack and notebook offline", async ({
  page,
  context,
}) => {
  test.skip(
    !process.env.STABLE_SITE || !process.env.NEXT_SITE,
    "Provide two sites containing /birdlate/",
  );
  test.setTimeout(150000);
  const { config, url, close } = await site(process.env.STABLE_SITE!);
  try {
    const address = url + "birdlate/";
    await page.goto(address);
    await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
    const generation = await installedGeneration(page);
    expect(generation).toBeTruthy();
    await page.getByLabel("查询名录").selectOption("ioc");
    await page.getByRole("searchbox").fill("マガモ");
    await button(page, "收藏此鸟").click();
    await expect(button(page, "已收藏 · 取消")).toBeVisible();
    await button(page, "收藏与历史").click();
    await button(page, "历史").click();
    await expect(
      page.getByRole("dialog").getByRole("heading", { name: "マガモ" }),
    ).toBeVisible();
    const oldEntry = await page
      .locator("script[type=module]")
      .getAttribute("src");
    config.root = resolve(process.env.NEXT_SITE!);
    const p = await reopenAfterShellChange(page, context, address);
    await expect(p.locator("script[type=module]")).not.toHaveAttribute(
      "src",
      oldEntry!,
    );
    await readyPack(p, 6, 40000);
    expect(await installedGeneration(p)).toBe(generation);
    await expect(button(p, "IOC 15.1")).toBeVisible();
    await button(p, "收藏").click();
    const dialog = p.getByRole("dialog");
    await expect(dialog).toContainText("Mallard");
    await expect(dialog).not.toContainText("待复核");
    await button(p, "历史").click();
    await expect(dialog).toContainText("マガモ");
    await button(p, "按原输入重查").click();
    await expect(
      p.getByRole("button", { name: "收藏此鸟", exact: true, pressed: true }),
    ).toBeVisible();
    await expect(p.locator("article h2[lang=la]")).toHaveText(
      "Anas platyrhynchos",
    );

    await p.getByRole("searchbox").fill("ルリビタキ");
    await button(p, "收藏此鸟").click();
    await expect(
      p.getByRole("button", { name: "收藏此鸟", exact: true, pressed: true }),
    ).toBeVisible();
    await button(p, "记录").click();
    await expect(
      dialog.getByRole("heading", { name: "ルリビタキ" }),
    ).toBeVisible();
    await p.getByLabel("关闭个人记录").click();

    // Restore only the static shell. Keep the exact same browser profile and data.
    await context.setOffline(false);
    config.root = resolve(process.env.STABLE_SITE!);
    const previous = await reopenAfterShellChange(p, context, address);
    await expect(previous.locator("script[type=module]")).toHaveAttribute(
      "src",
      oldEntry!,
    );
    await expect(previous.getByText(/✓ 离线就绪/)).toBeVisible({
      timeout: 40000,
    });
    expect(await installedGeneration(previous)).toBe(generation);
    await expect(previous.getByLabel("查询名录")).toHaveValue("ioc");
    await button(previous, "收藏与历史").click();
    const restored = previous.getByRole("dialog");
    await expect(restored).toContainText("Mallard");
    await expect(restored).toContainText("Red-flanked Bluetail");
    await button(previous, "历史").click();
    await expect(restored).toContainText("マガモ");
    await expect(restored).toContainText("ルリビタキ");
    await previous.getByLabel("关闭个人记录").click();
    await previous.getByRole("searchbox").fill("ルリビタキ");
    await expect(previous.locator("article h2[lang=la]")).toHaveText(
      "Tarsiger cyanurus",
    );
  } finally {
    close();
  }
});
