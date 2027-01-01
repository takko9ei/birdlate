import { deskURL, listDesk, readyPack, settingsDesk } from "./desk";
import { test, expect } from "@playwright/test";
test("installed base, update and offline reopen", async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(120000);
  const base = new URL(deskURL, baseURL);
  const requests: string[] = [];
  context.on("request", (r) => requests.push(r.url()));
  await page.goto(base.href);
  await readyPack(page, 6);
  const manifest = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    const m = await (
      await fetch(
        document.querySelector<HTMLLinkElement>("link[rel=manifest]")!.href,
      )
    ).json();
    return [
      reg.scope,
      navigator.serviceWorker.controller?.scriptURL,
      m.start_url,
      m.scope,
      ...m.icons.map((i: { src: string }) => i.src),
      document.querySelector<HTMLLinkElement>("link[rel=apple-touch-icon]")!
        .href,
    ];
  });
  expect(manifest).toEqual([
    base.href,
    base.href + "sw.js",
    base.pathname,
    base.pathname,
    base.pathname + "192.png",
    base.pathname + "512.png",
    base.pathname + "maskable.png",
    base.href + "apple-touch.png",
  ]);
  await page.getByRole("searchbox").fill("普通翠鸟");
  await expect(page.locator("article h2[lang=ja]")).toHaveText("カワセミ");
  await listDesk(page, "ioc");
  await page.getByRole("searchbox").fill("红胁蓝尾鸲");
  await expect(page.locator("article h2[lang=ja]")).toHaveText("ルリビタキ");
  await settingsDesk(page, "数据与离线");
  await page.getByText("检查数据更新").click();
  await page.getByText("确认下载安装", { exact: true }).click();
  await readyPack(page, 7);
  expect(requests).toContain(base.href + "data/latest.json");
  expect(requests).toContain(base.href + "data/dual-7.birdlate");
  expect(
    requests.filter(
      (s) =>
        !s.startsWith(base.href) && !s.startsWith("blob:" + base.origin + "/"),
    ),
  ).toEqual([]);
  await context.setOffline(true);
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto(base.href);
  await readyPack(fresh, 7);
  const decoded = await fresh.evaluate(async () => {
    const manifest = await (
      await fetch(
        document.querySelector<HTMLLinkElement>("link[rel=manifest]")!.href,
      )
    ).json();
    const icons = [
      ...manifest.icons,
      ...["apple-touch-icon", "icon"].map((rel) => ({
        src: document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)!
          .href,
      })),
    ];
    return Promise.all(
      icons.map(async ({ src, purpose }: { src: string; purpose?: string }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight, purpose ?? "any"];
      }),
    );
  });
  expect(decoded).toEqual([
    [192, 192, "any"],
    [512, 512, "any"],
    [512, 512, "maskable"],
    [180, 180, "any"],
    [32, 32, "any"],
  ]);
  await fresh.getByRole("searchbox").fill("ルリビタキ");
  await expect(fresh.locator("article h2[lang=la]")).toHaveText(
    "Tarsiger cyanurus",
  );
  await listDesk(fresh, "av");
  await fresh.getByRole("searchbox").fill("かわせみ");
  await expect(fresh.locator("article h2[lang=zh]")).toHaveText(
    "普通翠鸟 ／ 普通翠鳥",
  );
});
