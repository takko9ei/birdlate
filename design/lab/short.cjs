const { chromium } = require(process.cwd() + "/node_modules/playwright");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    for (const mode of ["A", "B", "C"]) {
      await p.goto("http://127.0.0.1:4261/design/lab/?mode=" + mode);
      const box = p.getByRole("searchbox");
      await box.click();
      await p.setViewportSize({ width: 390, height: 420 });
      await box.fill("マガモ");
      await p.screenshot({ path: process.argv[2] + "/short" + mode + ".png" });
      console.log(
        mode,
        await p.evaluate(() =>
          [
            ...document.querySelectorAll(
              'input,[lang=ja],[aria-label="复制日本語"]',
            ),
          ].map((el) => {
            const { x, y, width, height } = el.getBoundingClientRect();
            return [
              el.tagName,
              y,
              y + height,
              document.elementFromPoint(x + width / 2, y + height / 2) === el,
            ];
          }),
        ),
      );
      await p.setViewportSize({ width: 390, height: 844 });
    }
  } finally {
    await b.close();
  }
})();
