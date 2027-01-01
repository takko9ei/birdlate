import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { AddressInfo } from "node:net";

export async function site(initial = process.env.SITE_DIR ?? "apps/web/dist") {
  const config: {
    root: string;
    mode: string;
    count: number;
    beforeRead?: (path: string) => Promise<void>;
  } = { root: resolve(initial), mode: "normal", count: 0 };
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url!, "http://localhost").pathname;
      if (!/^\/[\w.\/-]*$/.test(path)) throw Error();
      if (path.includes("/data/")) {
        if (config.mode === "delay")
          await new Promise((r) => setTimeout(r, 350));
        if (config.mode === "broken" && ++config.count === 7) {
          res.end("[]");
          return;
        }
      }
      await config.beforeRead?.(path);
      const body = await readFile(
        config.root + (path.endsWith("/") ? path + "index.html" : path),
      );
      res.setHeader(
        "Content-Type",
        path.endsWith(".js")
          ? "text/javascript"
          : path.endsWith(".css")
            ? "text/css"
            : path.endsWith(".png")
              ? "image/png"
              : path.endsWith(".json")
                ? "application/json"
                : path.endsWith(".webmanifest")
                  ? "application/manifest+json"
                  : "text/html; charset=utf-8",
      );
      res.setHeader("Cache-Control", "no-store");
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return {
    config,
    url: "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/",
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}

export const entryPath = process.env.SITE_BASE ?? "/";
