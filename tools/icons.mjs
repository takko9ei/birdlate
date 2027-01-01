// Rasterize approved, static artwork as images only. Run from repo root.
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const browser = await chromium.launch({ executablePath: process.env.CHROME });
try {
  const page = await browser.newPage();
  const hashes = {
    "1-app": "ed68b688ec17e1e8b2022a5e84fede1547c4dc533d0448fdf4f6abf111763bf6",
    "1-tab": "9d302208194332a7aae4a01e8a75552c43873821ab734c971e3cc8bed073b90b",
  };
  for (const [name, n, src, scale] of [
    ["tab", 32, "1-tab", 1],
    ["apple-touch", 180, "1-app", 1],
    ["192", 192, "1-app", 1],
    ["512", 512, "1-app", 1],
    ["maskable", 512, "1-app", 456 / 512],
  ]) {
    const svg = await readFile("apps/web/brand/" + src + ".svg");
    if (createHash("sha256").update(svg).digest("hex") !== hashes[src])
      throw Error(src);
    const { png, radius } = await page.evaluate(
      async ({ data, n, scale }) => {
        const image = new Image();
        image.src = "data:image/svg+xml;base64," + data;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = n;
        const c = canvas.getContext("2d");
        c.fillStyle = "#185343";
        c.fillRect(0, 0, n, n);
        const inset = ((1 - scale) * n) / 2;
        c.drawImage(image, inset, inset, n * scale, n * scale);
        const pixels = c.getImageData(0, 0, n, n).data;
        let radius = 0;
        for (let i = 0; i < n * n; i++) {
          if (pixels[i * 4 + 3] !== 255) throw Error("Transparency");
          if (
            pixels[i * 4] === 24 &&
            pixels[i * 4 + 1] === 83 &&
            pixels[i * 4 + 2] === 67
          )
            continue;
          const dx = Math.abs((i % n) + 0.5 - n / 2) + 0.5,
            dy = Math.abs(Math.floor(i / n) + 0.5 - n / 2) + 0.5;
          radius = Math.max(radius, Math.hypot(dx, dy) / n);
        }
        return { png: canvas.toDataURL().split(",")[1], radius };
      },
      { data: svg.toString("base64"), n, scale },
    );
    console.log(name, radius);
    if (!radius || (name === "maskable" && radius > 0.4))
      throw Error("Unsafe mask");
    await writeFile(
      "apps/web/public/" + name + ".png",
      Buffer.from(png, "base64"),
    );
  }
} finally {
  await browser.close();
}
