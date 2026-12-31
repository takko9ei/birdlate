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
          theme_color: "#174f41",
          background_color: "#f8f8f2",
          display: "standalone",
          icons: [192, 512].map((n) => ({
            src: base + n + ".png",
            sizes: n + "x" + n,
            type: "image/png",
          })),
        },
      }),
    ],
  };
});
