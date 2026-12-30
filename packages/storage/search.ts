import Dexie, { type Table } from "dexie";
import {
  match,
  key,
  langs,
  unique,
  type Bird,
  type Lang,
  type Hits,
} from "../core";
import meta from "../../apps/web/meta.json";
type Gram = {
  entries?: Record<string, Gram>;
  key: string;
  ids?: number[];
  words?: Record<string, number[]>;
};
const db = new Dexie("BirdLate-" + meta.sha) as Dexie & {
  birds: Table<Bird, number>;
  grams: Table<Gram, string>;
  checks: Table<{ sha: string }, string>;
};
db.version(1).stores({ birds: "id", grams: "key", checks: "sha" });
const cache = new Map<string, Gram>();
function bucket(token: string) {
  let n = 0;
  for (const c of token) n = (n * 31 + c.codePointAt(0)!) % 4096;
  return "ioc:" + n;
}
async function read(token: string, ioc: boolean) {
  const k = ioc ? bucket(token) : token;
  let row = cache.get(k);
  if (!row) {
    row = await db.grams.get(k);
    if (row) {
      if (cache.size >= 48) cache.delete(cache.keys().next().value!);
      cache.set(k, row);
    }
  }
  return ioc ? row?.entries?.[token] : row;
}
async function verify(ids: number[], raw: string, input: Lang[]) {
  return match(
    (await db.birds.bulkGet(ids)).filter((x): x is Bird => !!x),
    raw,
    input,
  );
}
async function search(raw: string, input: Lang[], cursor = 0, ioc = false) {
  const q = key(raw);
  if (!q) return { hits: [] };
  // Check the full exact bucket first, regardless of page size or input language.
  const chars = Array.from(q);
  const words = (await read("=" + chars.slice(0, 2).join(""), ioc))?.words;
  if (words && Object.hasOwn(words, q)) {
    const hits = (await verify([...new Set(words[q])], raw, input)).filter(
      (h) => h.exact || h.conflict,
    );
    if (hits.length) return { hits };
  }
  const tokens = [
    ...new Set(
      Array.from({ length: Math.max(1, chars.length - 1) }, (_, i) =>
        chars.slice(i, i + 2).join(""),
      ),
    ),
  ];
  const locales = input.includes("en") ? [...input, "old"] : input;
  const candidates = new Set<number>();
  for (const l of locales) {
    const lists = (
      await Promise.all(
        tokens.map(async (t) => (await read(l + ":" + t, ioc))?.ids ?? []),
      )
    ).sort((a, b) => a.length - b.length);
    let ids = lists[0];
    for (const list of lists.slice(1)) {
      if (!ids.length) break;
      const s = new Set(list);
      ids = ids.filter((x) => s.has(x));
    }
    for (const id of ids) candidates.add(id);
  }
  const ids = [...candidates].sort((a, b) => a - b);
  const hits: Hits = [];
  for (let i = cursor; i < ids.length; i += 48) {
    for (const hit of await verify(ids.slice(i, i + 48), raw, input)) {
      if (hits.length === 40) return { hits, next: ids.indexOf(hit.b.id, i) };
      hits.push(hit);
    }
  }
  return { hits };
}
async function check() {
  if (
    !(await db.checks.get(meta.sha)) ||
    (await db.birds.count()) !== meta.species ||
    (await db.grams.count()) !== meta.grams
  )
    return false;
  for (const [raw, id] of [
    ["かわびたき", 27919],
    ["Somali Ostrich", 4],
    ["Stilpnia cayana", 33692],
  ] as const)
    if (unique((await search(raw, langs)).hits)?.b.id !== id) return false;
  for (const q of ["ルリビタキ", "红胁蓝尾鸲"]) {
    if (
      unique((await search(q, langs, 0, true)).hits)?.b.ioc !==
      "Tarsiger_cyanurus"
    )
      return false;
  }
  return (await search("水鸲", langs)).hits[0]?.b.id === 27919;
}
async function init() {
  if (await check()) return;
  cache.clear();
  let loaded = 0;
  for (const chunk of meta.chunks) {
    const res = await fetch("/data/" + chunk.path, { cache: "no-store" });
    if (!res.ok) throw Error("fetch");
    const bytes = await res.arrayBuffer();
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      (x) => x.toString(16).padStart(2, "0"),
    ).join("");
    if (bytes.byteLength !== chunk.size || digest !== chunk.sha)
      throw Error("digest");
    const rows = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(rows) || rows.length !== chunk.count)
      throw Error("count");
    // Idempotent writes to a content-addressed DB. Unverified generations stay unreadable.
    await db.table(chunk.table).bulkPut(rows);
    loaded += chunk.size;
    postMessage({ loaded });
  }
  await db.transaction("rw", db.birds, db.grams, db.checks, async () => {
    await db.checks.put({ sha: meta.sha });
    if (!(await check())) throw Error("probe");
  });
}
self.onmessage = async ({ data }) => {
  const { id, raw, input, cursor, ioc } = data;
  try {
    if (!id) {
      await init();
      postMessage({ ready: true });
    } else
      postMessage({ id, cursor, ...(await search(raw, input, cursor, ioc)) });
  } catch {
    postMessage({ error: true, id });
  }
};
