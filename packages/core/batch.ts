import { output, unique, type Hits, type Lang } from "./index";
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
// A shape hint for explicitly scientific input only. Never a rank assignment.
export function rankHint(raw: string, input: Lang[]) {
  if (input.length !== 1 || input[0] !== "la") return "";
  const s = raw.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (/^[a-z]+ [a-z]+ [a-z]+$/i.test(s)) return "疑似亚种三名法";
  if (/^[a-z]+ [a-z]+( [a-z]+)? [x×] [a-z]+ [a-z]+( [a-z]+)?$/i.test(s))
    return "疑似杂交组合";
  return "";
}
export function result(
  line: Line,
  out: Lang[],
  strict: boolean,
  input: Lang[] = [],
  opts?: { targetIOC: boolean; region: string; fallback: boolean },
) {
  const { query, hits, pick } = line;
  const h =
    pick === undefined ? unique(hits) : hits.find((x) => x.b.id === pick);
  const resolved =
    h &&
    output(
      h.b,
      opts ? !!h.b.ioc !== opts.targetIOC : h.foreign,
      strict,
      opts?.region ?? "",
      opts?.fallback ?? true,
    );
  const bird = resolved?.primary;
  const names = out.map((l) => resolved?.text[l] ?? "");
  const state = !query.trim()
    ? "空行"
    : !hits.length
      ? rankHint(query, input)
        ? rankHint(query, input) + " · 仅收录种级，待核"
        : "无精确匹配"
      : !h
        ? "待选择"
        : !bird
          ? resolved?.edge.scope === "unknown"
            ? "来源范围待核"
            : "范围变化 · 待核"
          : (pick !== undefined ? "手选" : "精确") +
            ((opts ? !!h.b.ioc !== opts.targetIOC : h.foreign)
              ? " · 等范围"
              : "") +
            (!resolved?.edge.equivalent && resolved?.edge.targets.length
              ? " · 本名录原名，跨表范围不同或待核"
              : "") +
            (out.some((l) => resolved?.origins[l]?.ioc && !bird.ioc)
              ? " · IOC 补名"
              : "") +
            (bird.local &&
            out.some((l) => (l === "zh" || l === "ja") && bird.local?.[l])
              ? " · 本地 Sparse 补名"
              : "");
  return {
    names,
    reference:
      !bird && h && resolved ? { source: h.b, edge: resolved.edge } : undefined,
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
export function tsv(
  rows: Line[],
  out: Lang[],
  strict: boolean,
  input: Lang[] = [],
  opts?: { targetIOC: boolean; region: string; fallback: boolean },
) {
  return rows
    .map((l) => {
      const { names, state } = result(l, out, strict, input, opts);
      return [l.raw, ...names, state, l.query === l.raw ? "" : l.query]
        .map(cell)
        .join("\t");
    })
    .join("\n");
}
