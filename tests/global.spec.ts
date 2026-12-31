import { observe, diagnose } from "./trace";
import { test, expect } from "@playwright/test";
test("offline global index, pagination and latency", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible();
  const box = page.getByRole("searchbox");
  await box.fill("a");
  const choices = page.locator("[data-candidate]");
  await expect(choices).toHaveCount(40);
  await page.getByText("显示更多候选").click();
  await expect(choices).toHaveCount(80);
  expect(new Set(await choices.allTextContents()).size).toBe(80);
  await box.fill("Stilpnia cayana");
  await expect(page.locator("article h2[lang=en]")).toHaveText(
    "Burnished-buff Tanager",
  );
  const samples = await page.evaluate(async () => {
    const input =
      document.querySelector<HTMLInputElement>("input[type=search]")!;
    const times: number[] = [];
    for (let i = 0; i < 40; i++) {
      const [q, result] = [
        ["Somali Ostrich", "Somali Ostrich"],
        ["Anas platyrhynchos", "Mallard"],
        ["かわびたき", "Plumbeous Water Redstart"],
        ["Stilpnia cayana", "Burnished-buff Tanager"],
      ][i % 4];
      const start = performance.now();
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, q);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      while (
        document.querySelector("article h2[lang=en]")?.textContent !== result
      ) {
        if (performance.now() - start > 2500) throw Error(q);
        await new Promise(requestAnimationFrame);
      }
      await new Promise(requestAnimationFrame);
      times.push(performance.now() - start);
    }
    return times.sort((a, b) => a - b);
  });
  console.log(
    "offline 40 exact queries ms median",
    samples[19],
    "p95",
    samples[37],
  );
});
test("corrupt block fails closed and recovers", async ({ page }) => {
  await observe(page);
  await page.route("**/data/av26-*.json", (route) =>
    route.fulfill({ body: "[]" }),
  );
  await page.goto("/");
  await expect(page.getByText(/本地数据不可用/)).toBeVisible();
  await expect(page.getByText(/✓ 离线就绪/)).toHaveCount(0);
  await page.unrouteAll();
  await page.reload();
  try {
    await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  } finally {
    await diagnose(page);
  }
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible();
});

test("stale activating snapshot and lost verification replies", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await page.context().setOffline(true);
  await page.locator("footer summary").click();
  await page.evaluate(() => {
    const proto = ServiceWorker.prototype;
    Object.defineProperty(proto, "state", { get: () => "activating" });
    const send = proto.postMessage;
    proto.postMessage = function (...args: any[]) {
      if (
        args[0]?.asset &&
        (args[0].attempt === 0 || document.body.dataset.drop)
      )
        return;
      return Reflect.apply(send, this, args);
    };
    document.body.dataset.drop = "all";
    dispatchEvent(new Event("pageshow"));
  });
  await expect(page.locator("[data-shell]")).toContainText("未收到回复", {
    timeout: 14000,
  });
  await expect(page.getByText(/✓ 离线就绪/)).toHaveCount(0);
  await page.evaluate(() => delete document.body.dataset.drop);
  await page.getByText("重试应用自检").click();
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 10000 });
});
