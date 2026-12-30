import Dexie, { type Table } from "dexie";
import { match, key, langs, unique, type Bird, type Lang } from "../core";
import meta from "../../apps/web/meta.json";
const db = new Dexie("BirdLate-" + meta.sha) as Dexie & {
  birds: Table<Bird, number>;
  grams: Table<{ key: string; ids: number[] }, string>;
  checks: Table<{ sha: string }, string>;
};
db.version(1).stores({ birds: "id", grams: "key", checks: "sha" });
async function search(raw: string, input: Lang[]) {
  const q = key(raw);
  if (!q) return [];
  const grams = Array.from(
    new Set(
      Array.from({ length: Math.max(1, q.length - 1) }, (_, i) =>
        q.slice(i, i + 2),
      ),
    ),
  );
  const lists = (await db.grams.bulkGet(grams))
    .map((r) => r?.ids ?? [])
    .sort((a, b) => a.length - b.length);
  let ids = lists[0];
  for (const list of lists.slice(1)) {
    const s = new Set(list);
    ids = ids.filter((x) => s.has(x));
  }
  return match(
    (await db.birds.bulkGet(ids)).filter((x): x is Bird => !!x),
    raw,
    input,
  );
}
async function check() {
  return (
    !!(await db.checks.get(meta.sha)) &&
    (await db.birds.count()) === 200 &&
    unique(await search("かわびたき", langs))?.b.id === 27919
  );
}
async function init() {
  if (await check()) return;
  const bytes = await (await fetch("/data/sample.json")).arrayBuffer();
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  if (bytes.byteLength !== meta.size || digest !== meta.sha)
    throw Error("digest");
  const pack = JSON.parse(new TextDecoder().decode(bytes));
  await db.transaction("rw", db.birds, db.grams, db.checks, async () => {
    await db.birds.clear();
    await db.grams.clear();
    await db.birds.bulkAdd(pack.birds);
    await db.grams.bulkAdd(pack.grams);
    await db.checks.put({ sha: digest });
    if (!(await check())) throw Error("probe");
  });
}
self.onmessage = async ({ data }) => {
  const { id, raw, input } = data;
  try {
    if (!id) {
      await init();
      postMessage({ ready: true });
    } else postMessage({ id, hits: await search(raw, input) });
  } catch {
    postMessage({ error: true, id });
  }
};
