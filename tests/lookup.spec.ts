import { expect, test } from "@playwright/test";

test("only completed current searches can report a miss", async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000);
  // Gate requests to the real worker, never synthesize results or delay the application.
  await page.addInitScript(() => {
    const queue = new Map<string, () => void>();
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (data: any) {
      if (data.id && data.raw && !data.cursor) {
        queue.set(
          data.raw,
          () =>
            new Promise<void>((resolve) => {
              const ack = (event: MessageEvent) => {
                if (event.data.id !== data.id) return;
                this.removeEventListener("message", ack);
                requestAnimationFrame(() =>
                  requestAnimationFrame(() => resolve()),
                );
              };
              this.addEventListener("message", ack);
              send.call(this, data, []);
            }),
        );
        return;
      }
      send.call(this, data, []);
    };
    Object.assign(window, { queue });
  });
  await page.setViewportSize({ width: 390, height: 520 });
  await page.goto(process.env.BIRDLATE_TEST_URL || "/");
  await expect(page.getByText(/✓ 离线就绪/)).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  const box = page.getByRole("searchbox"),
    result = page.locator("article");
  const wait = async (q: string) => {
    await box.fill(q);
    await page.waitForFunction((q) => (window as any).queue.has(q), q);
  };
  const release = async (q: string) =>
    page.evaluate((q) => {
      const m = (window as any).queue;
      const send = m.get(q);
      m.delete(q);
      return send();
    }, q);
  const miss = "当前名称包暂无匹配";
  await page
    .locator("label[for=bird-search]")
    .click({ position: { x: 14, y: 20 } });
  await expect(box).toBeFocused();
  await wait("Mallard");
  await release("Mallard");
  await expect(result.locator("h2[lang=en]")).toHaveText("Mallard");
  await wait("普通翠鸟");

  expect(await result.innerText()).not.toContain(miss);
  await expect(result).toHaveAttribute("aria-busy", "true");
  await expect(page.getByText("正在本机查询…")).toBeVisible();
  await expect(result.locator("h2")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("held.png") });
  await wait("xyz-no-match");
  await wait("ハシブトガラス");
  await release("xyz-no-match");
  await expect(result).toHaveAttribute("aria-busy", "true");
  await release("ハシブトガラス");
  await expect(result.locator("aside")).toContainText("大嘴乌鸦");
  await release("普通翠鸟");
  await expect(result).not.toContainText("カワセミ");
  await expect(result).toHaveAttribute("aria-busy", "false");
  await wait("unknown123");
  await release("unknown123");
  await expect(result).toContainText(miss);
  await wait("マガモ");
  await box.clear();
  await release("マガモ");
  await expect(result.getByText("试查一个鸟名")).toBeVisible();
  await expect(result.locator("h2[lang]")).toHaveCount(0);
});
