import Dexie, { type Table } from "dexie";
import type { Bird } from "../core";
import { installed, approved, obtain, type Transfer } from "./portable";
import current from "../../apps/web/meta.json";
import legacy from "./legacy.json";

export type Gram = {
  entries?: Record<string, Gram>;
  key: string;
  ids?: number[];
  words?: Record<string, number[]>;
};
export type Generation = {
  id: string;
  version: string;
  sha: string;
  installed: number;
};
export type Slots = { active?: Generation; previous?: Generation };
type Chunk = (typeof current.chunks)[number];
type Row = Bird | Gram;
const store = new Dexie("BirdLate-pack-v4") as Dexie & {
  slots: Table<Slots, string>;
  blocks: Table<ArrayBuffer, string>;
};
store.version(1).stores({ slots: "", blocks: "" });
const oldName = "BirdLate-" + legacy.sha;
const old = new Dexie(oldName, { autoOpen: true }) as Dexie & {
  birds: Table<Bird, number>;
  grams: Table<Gram, string>;
  checks: Table<{ sha: string }, string>;
};
old.version(1).stores({ birds: "id", grams: "key", checks: "sha" });
export const legacyGeneration: Generation = {
  id: "legacy",
  version: legacy.version,
  sha: legacy.sha,
  installed: 0,
};
export const slots = async (): Promise<Slots> =>
  (await store.slots.get("active")) ?? {};
const storageKey = (g: Generation, c: Chunk) => g.id + "/" + c.sha;
async function validate(bytes: ArrayBuffer, c: { sha: string; size: number }) {
  if (bytes.byteLength !== c.size) throw Error("分块大小不符");
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== c.sha) throw Error("分块校验失败");
}
function index(c: Chunk, bytes: ArrayBuffer) {
  const rows: Row[] = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  );
  if (!Array.isArray(rows) || rows.length !== c.count) throw Error("条数不符");
  const map = new Map<number | string, Row>();
  for (const r of rows) {
    const k = "id" in r ? r.id : r.key;
    if (typeof k !== typeof c.first || k < c.first || k > c.last || map.has(k))
      throw Error("索引结构异常");
    map.set(k, r);
  }
  return map;
}
export class Reader {
  private cache = new Map<string, Promise<Map<string | number, Row>>>();
  constructor(readonly gen: Generation) {}
  private get manifest() {
    return installed(this.gen);
  }
  private async load(c: Chunk) {
    const bytes = await store.blocks.get(storageKey(this.gen, c));
    if (!bytes) throw Error("分块丢失");
    await validate(bytes, c);
    return index(c, bytes);
  }
  private async get(k: string | number, ioc: boolean) {
    const c = this.manifest.chunks.find(
      (c) =>
        c.ioc === ioc &&
        typeof c.first === typeof k &&
        c.first <= k &&
        k <= c.last,
    );
    if (!c) return;
    let promise = this.cache.get(c.sha);
    this.cache.delete(c.sha);
    if (!promise) promise = this.load(c);
    this.cache.set(c.sha, promise);
    if (this.cache.size > 8) this.cache.delete(this.cache.keys().next().value!);
    return (await promise).get(k);
  }
  gram(k: string, ioc: boolean) {
    return this.gen.id === "legacy"
      ? old.grams.get(k)
      : (this.get(k, ioc) as Promise<Gram | undefined>);
  }
  birds(ids: number[]) {
    return this.gen.id === "legacy"
      ? old.birds.bulkGet(ids)
      : Promise.all(
          ids.map(
            (id) => this.get(id, id >= 100000) as Promise<Bird | undefined>,
          ),
        );
  }
  async verify(full: boolean, signal?: AbortSignal) {
    if (this.gen.id === "legacy") {
      if (
        this.gen.sha !== legacy.sha ||
        !(await Dexie.exists(oldName)) ||
        !(await old.checks.get(legacy.sha)) ||
        (await old.birds.count()) !== legacy.species ||
        (await old.grams.count()) !== legacy.grams
      )
        throw Error("旧包不可用");
      if (full) await verifyLegacy();
      return;
    }

    const keys = await store.blocks
      .where(":id")
      .startsWith(this.gen.id + "/")
      .primaryKeys();
    if (
      keys.length !== this.manifest.chunks.length ||
      this.manifest.chunks.some((c) => !keys.includes(storageKey(this.gen, c)))
    )
      throw Error("分块不完整");
    if (full) {
      for (const c of this.manifest.chunks) {
        signal?.throwIfAborted();
        await this.load(c);
      }
    }
  }
}
// 0.4 used one object per row. Restore the builder's original ordering only on explicit verification.
async function verifyLegacy() {
  const grams = await old.grams.toArray();
  const group = (r: Gram) =>
    r.key.startsWith("ioc:") ? 2 : r.key.startsWith("=") ? 1 : 0;
  grams.sort((a, b) => group(a) - group(b));
  const birds = await old.birds.toArray();
  for (const c of legacy.chunks) {
    const rows = (c.table === "birds" ? birds : grams).splice(0, c.count);
    await validate(new TextEncoder().encode(JSON.stringify(rows)).buffer, c);
  }
}
export async function commit(before: Slots, after: Slots) {
  await store.transaction("rw", store.slots, async () => {
    const now = await slots();
    if (
      now.active?.id !== before.active?.id ||
      now.previous?.id !== before.previous?.id
    )
      throw Error("其他页面已切换数据包，请刷新");
    await store.slots.put(after, "active");
  });
}
export async function stage(
  ctrl: AbortController,
  probe: (db: Reader) => Promise<void>,
  request?: Transfer,
) {
  const currentPack = request ? approved(request.header).package : current;
  const parts = request ? await obtain(request, ctrl.signal) : undefined;
  if (parts) postMessage({ phase: "正在写入并校验", loaded: 0 });

  const g = {
    id: crypto.randomUUID(),
    version: currentPack.version,
    sha: currentPack.sha,
    installed: Date.now(),
  };
  let loaded = 0;
  const pending = [...currentPack.chunks];
  const signal = ctrl.signal;
  async function download() {
    while (pending.length) {
      signal.throwIfAborted();
      const c = pending.shift()!;
      const response = parts
        ? parts.get(c.sha)!
        : await fetch(import.meta.env.BASE_URL + "data/" + c.path, {
            cache: "no-store",
            redirect: "error",
            signal,
          });
      if (response instanceof Response && !response.ok) throw Error("下载失败");
      const bytes = await response.arrayBuffer();
      await validate(bytes, c);
      await store.blocks.put(bytes, storageKey(g, c));
      loaded += bytes.byteLength;
      postMessage({ loaded });
    }
  }
  let reason: unknown;
  await Promise.all(
    Array.from({ length: 4 }, () =>
      download().catch((e) => {
        if (!reason) reason = e;
        ctrl.abort();
      }),
    ),
  );
  try {
    if (reason) throw reason;
    postMessage({ phase: "验证本地分块" });
    const reader = new Reader(g);
    await reader.verify(true, signal);
    signal.throwIfAborted();
    await probe(reader);
    signal.throwIfAborted();
    return reader;
  } catch (error) {
    await discard(g.id).catch(() => {});
    throw error;
  }
}
// Only incomplete, uncommitted stages can be removed without coordinating readers.
export async function discard(id: string) {
  if (id !== "legacy")
    await store.blocks
      .where(":id")
      .startsWith(id + "/")
      .delete();
}
export async function withWriter<T>(task: () => Promise<T>) {
  if (!navigator.locks) throw Error("浏览器缺少更新锁");
  return navigator.locks.request("BirdLate-write-v4", task);
}
// Called under the writer lock. Closed tabs release their shared generation locks.
export async function collect(state: Slots) {
  const ids = new Set(
    (await store.blocks.toCollection().primaryKeys()).map(
      (k) => k.split("/")[0],
    ),
  );
  for (const id of ids) {
    if (id === state.active?.id || id === state.previous?.id) continue;
    await navigator.locks.request(
      "BirdLate-pin-" + id,
      { ifAvailable: true },
      async (lock) => {
        if (lock) await discard(id);
      },
    );
  }
}
