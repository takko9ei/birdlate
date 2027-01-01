import { test, expect } from "@playwright/test";
import { site } from "./local-site";
import { resolve } from "node:path";
import { readyPack, button } from "./desk";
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
    await page.evaluate(async () => {
      const sw = await navigator.serviceWorker.ready;
      const controlled = new Promise<void>((ok) =>
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => ok(),
          { once: true },
        ),
      );
      await sw.update();
      await controlled;
    });
    await context.setOffline(true);
    await page.close();
    const p = await context.newPage();
    await p.goto(address);
    await expect(p.locator("script[type=module]")).not.toHaveAttribute(
      "src",
      oldEntry!,
    );
    await readyPack(p, 6, 40000);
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
  } finally {
    close();
  }
});
