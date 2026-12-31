import { official, unique, type Hits, type Lang } from "./index";
export type Line = {
  id: number;
  raw: string;
  query: string;
  hits: Hits;
  pick?: number;
};
export const split = (s: string) =>
  s
    .split(/\r\n?|\n/)
    .map((raw, i): Line => ({ id: i + 1, raw, query: raw, hits: [] }));
export function result(line: Line, out: Lang[], strict: boolean) {
  const { query, hits, pick } = line;
  const h =
    pick === undefined ? unique(hits) : hits.find((x) => x.b.id === pick);
  const bird = h && official(h.b, strict);
  const names = out.map((l) => bird?.[l] ?? "");
  const state = !query.trim()
    ? "空行"
    : !hits.length
      ? "无精确匹配"
      : !h
        ? "待选择"
        : pick !== undefined
          ? "手选"
          : h.via === "old"
            ? "旧名命中"
            : "精确";
  return {
    names,
    state: state + (bird && names.includes("") ? " · 缺名" : ""),
    issue: !bird || names.includes(""),
  };
}
// Escape spreadsheet formulas, never let an embedded tab create an extra column.
function cell(text: string) {
  const s = text
    .replaceAll("\\", "\\\\")
    .replaceAll("\t", "\\t")
    .replace(/[\r\n]/g, " ");
  return /^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" + s : s;
}
export function tsv(rows: Line[], out: Lang[], strict: boolean) {
  return rows
    .map((l) => {
      const { names, state } = result(l, out, strict);
      return [l.raw, ...names, state, l.query === l.raw ? "" : l.query]
        .map(cell)
        .join("\t");
    })
    .join("\n");
}
