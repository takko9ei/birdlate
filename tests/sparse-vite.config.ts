// Explicit test build only. The shipping Vite config never reads fixture trust anchors.
import { readFileSync } from "node:fs";
import { defineConfig, mergeConfig } from "vite";
import base from "../vite.config";

export default defineConfig(async (env) => {
  const fixtures = process.env.SPARSE_FIXTURE_DIR;
  if (!fixtures) throw Error("Generate fixtures and set SPARSE_FIXTURE_DIR.");
  const sources = JSON.parse(readFileSync(fixtures + "/sources.json", "utf8"));
  return mergeConfig(await base(env), {
    publicDir: process.env.TEST_PUBLIC_DIR || "public",
    worker: {
      plugins: () => [
        {
          name: "synthetic-sparse-trust-anchor",
          enforce: "pre",
          load(id: string) {
            if (id.endsWith("/packages/storage/sparse-source.ts"))
              return "export const sparseSources = " + JSON.stringify(sources);
          },
        },
      ],
    },
  });
});
