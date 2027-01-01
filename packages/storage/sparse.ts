import Dexie, { type Table } from "dexie";
import bridge from "./bridge.json";
import { key, type Bird } from "../core";
import type { Gram } from "./pack";
import { sparseSources } from "./sparse-source";

type Name = NonNullable<Bird["local"]>;
type Rows = [number, Name][];
const db = new Dexie("BirdLate-local-Sparse-20261027") as Dexie & {
  layers: Table<{ json: string; sha: string }, string>;
};
db.version(1).stores({ layers: "" });
async function sha(data: ArrayBuffer) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
// These offsets apply only after exact whole-file verification by pinned digest.
// Stream only Sparse and shared strings. No archive paths, macros or formulas run.
async function* fragments(
  file: File,
  start: number,
  length: number,
  end: string,
) {
  const reader = file
    .slice(start, start + length)
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
    .getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let tail = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const parts = (tail + decoder.decode(value, { stream: true })).split(end);
    tail = parts.pop()!;
    if (tail.length > 200000) throw Error();
    yield parts;
  }
}
export async function parse(file: File) {
  const sameSize = sparseSources.filter((source) => source.size === file.size);
  const digest = sameSize.length ? await sha(await file.arrayBuffer()) : "";
  const source = sameSize.find((candidate) => candidate.sha === digest);
  if (!source)
    throw Error("请选择 2026-10-27 原版名称矩阵，文件大小或摘要不符");
  const rows: number[][] = [],
    wanted = new Set<number>();
  for await (const group of fragments(file, ...source.sheet, "</row>")) {
    for (const row of group) {
      const cells: number[] = [];
      for (const m of row.matchAll(
        /<c r="(B|C|D|AC|BV)\d+"[^>]* t="s"><v>(\d+)<\/v>/g,
      )) {
        cells[["B", "C", "D", "AC", "BV"].indexOf(m[1])] = +m[2];
        wanted.add(+m[2]);
      }
      rows.push(cells);
    }
  }
  let i = 0;
  const names = new Map<number, string>();
  for await (const group of fragments(file, ...source.strings, "</si>")) {
    for (const part of group) {
      if (wanted.has(i)) {
        const value = part.match(/<t(?: [^>]*)?>([^<]*)<\/t>$/)?.[1];
        if (value === undefined) throw Error();
        names.set(
          i,
          value
            .replaceAll("&lt;", "<")
            .replaceAll("&gt;", ">")
            .replaceAll("&quot;", '"')
            .replaceAll("&apos;", "'")
            .replaceAll("&amp;", "&"),
        );
      }
      i++;
    }
  }
  const result: Rows = [];
  const keys: Record<string, (number | string)[]> = bridge;
  for (const row of rows) {
    const [rank, code, concept, zh, ja] = row.map((n) => names.get(n));
    if (rank !== "species" || !code || !concept || !Object.hasOwn(keys, code))
      continue;
    const [id, expected] = keys[code];
    if (expected !== concept || typeof id !== "number") continue;
    const entry: Name = { code, concept };
    if (zh && /[一-鿿]/.test(zh)) entry.zh = zh;
    if (ja && /[ァ-ヿぁ-ゖ一-鿿]/.test(ja)) entry.ja = ja;
    if (entry.zh || entry.ja) result.push([id, entry]);
  }
  validate(result);
  return result;
}
function validate(rows: Rows) {
  if (
    rows.length !== 11143 ||
    new Set(rows.map(([id]) => id)).size !== 11143 ||
    rows.filter(([, b]) => b.ja).length !== 10556 ||
    rows.some(([, b]) => !b.zh)
  )
    throw Error("名称表校验未通过");
}
export async function replace(rows?: Rows) {
  if (!rows) return db.layers.delete("active");
  const json = JSON.stringify(rows);
  const hash = await sha(new TextEncoder().encode(json).buffer);
  await db.layers.put({ json, sha: hash }, "active");
}
export async function loadLayer() {
  const saved = await db.layers.get("active");
  if (!saved) return;
  if ((await sha(new TextEncoder().encode(saved.json).buffer)) !== saved.sha)
    throw Error();
  const rows: Rows = JSON.parse(saved.json);
  validate(rows);
  const byId = new Map(rows),
    grams = new Map<string, Gram>();
  function gram(k: string) {
    let g = grams.get(k);
    if (!g) {
      g = { key: k };
      grams.set(k, g);
    }
    return g;
  }
  for (const [id, row] of rows)
    for (const lang of ["zh", "ja"] as const) {
      const name = row[lang];
      if (!name) continue;
      const word = key(name),
        chars = Array.from(word);
      const words = (gram("=" + chars.slice(0, 2).join("")).words ??=
        Object.create(null));
      (words[word] ??= []).push(id);
      const tokens = new Set<string>();
      chars.forEach((c, i) => {
        tokens.add(c);
        if (i) tokens.add(chars[i - 1] + c);
      });
      for (const token of tokens)
        (gram(lang + ":" + token).ids ??= []).push(id);
    }
  return { byId, grams };
}
export type Layer = Awaited<ReturnType<typeof loadLayer>>;
