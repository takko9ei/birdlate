const { chromium } = require(process.cwd() + "/node_modules/playwright");
const assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({
      permissions: ["clipboard-read", "clipboard-write"],
    });
    for (const width of [390, 1280, 320, 375, 430, 768, 1440]) {
      await p.setViewportSize({ width, height: 844 });
      for (const mode of ["A", "B", "C"]) {
        await p.emulateMedia({
          colorScheme: width === 320 || width === 1440 ? "dark" : "light",
        });
        await p.goto("http://127.0.0.1:4261/design/lab/?mode=" + mode);
        const input = p.getByRole("searchbox");
        await input.click();
        await input.fill("マガモ");
        if (mode === "C") await input.press("Enter");
        const copy = p.getByLabel("复制日本語");
        await copy.waitFor({ timeout: 4000 });
        const shot = (name) =>
          p.screenshot({
            path: process.argv[2] + "/" + mode + width + name + ".png",
          });
        await shot("");
        console.log(
          mode,
          width,
          await p.evaluate(() => [
            Math.round(document.querySelector("h2").getBoundingClientRect().y),
            Math.round(
              document.querySelector("[lang=ja]").getBoundingClientRect().y,
            ),
            document.documentElement.scrollWidth - innerWidth,
            [...document.querySelectorAll("input,button")].filter(
              (x) => x.offsetWidth && x.getBoundingClientRect().bottom <= 844,
            ).length,
          ]),
        );
        await copy.click();
        await p.getByText("已复制 日本語").waitFor({ timeout: 3500 });
        assert.equal(
          await p.evaluate(() => navigator.clipboard.readText()),
          "マガモ",
        );
        await p.getByLabel("放大日本語").click();
        await p.keyboard.press("Escape");
        if (!(await input.isVisible()))
          await p.getByText("查另一个鸟名").click();
        await input.fill("Common Kingfisher");
        await p
          .getByText("カワセミ", { exact: true })
          .first()
          .waitFor({ timeout: 3000 });
        if (mode === "C") await p.getByText("English", { exact: true }).click();
        await shot("next");
      }
    }
  } finally {
    await b.close();
  }
})();
