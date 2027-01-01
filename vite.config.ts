import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig(({ mode }) => {
  const base = mode === "pages" ? "/birdlate/" : "/";
  return {
    base,
    root: "apps/web",
    plugins: [
      VitePWA({
        scope: base,
        strategies: "injectManifest",
        srcDir: ".",
        filename: "sw.ts",
        injectRegister: "auto",
        injectManifest: {
          globPatterns: ["**/*.{html,js,css,png,webmanifest}"],
        },
        manifest: {
          name: "BirdLate",
          lang: "zh-CN",
          start_url: base,
          scope: base,
          short_name: "BirdLate",
          theme_color: "#185343",
          background_color: "#f7f7f0",
          display: "standalone",
          icons: [
            ...[192, 512].map((n) => ({
              src: base + n + ".png",
              sizes: n + "x" + n,
              type: "image/png",
            })),
            {
              src: base + "maskable.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
      }),
    ],
  };
});
