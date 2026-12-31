export const labels = {
  zh: "中文",
  ja: "日本語",
  en: "English",
  la: "学名",
};
export type Lang = keyof typeof labels;
export const langs = Object.keys(labels) as Lang[];
export type Bird = {
  id: number;
  family: string;
  en: string;
  la: string;
  old?: string;
  ioc?: string;
  zhNames?: string[];
} & Partial<Record<Lang, string>>;
export function key(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96))
    .replace(/[\s‐‑–—-]+/g, " ")
    .trim();
}
export function match(birds: Bird[], raw: string, input: Lang[]) {
  const q = key(raw);
  if (!q) return [];
  return birds
    .flatMap((source) => {
      const b = source.zhNames
        ? { ...source, zh: source.zhNames.join(" ／ ") }
        : source;
      const values = (l: Lang | "old") =>
        l === "zh" && b.zhNames ? b.zhNames : b[l] ? [b[l]!] : [];

      const choices = [
        ...input,
        ...(input.includes("en") ? ["old" as const] : []),
      ].filter((l) => values(l).some((v) => key(v).includes(q)));
      const exact = choices.find((l) => values(l).some((v) => key(v) === q));
      const conflict =
        input.includes("zh") &&
        b.zhNames?.some(
          (name) =>
            name.includes("〔") &&
            name.split(/[〔〕，、]/).some((s) => key(s) === q),
        );
      const via = exact ?? (conflict ? "zh" : choices[0]);
      return via ? [{ b, via, exact: !!exact, conflict: !!conflict }] : [];
    })
    .sort((a, b) => Number(b.exact) - Number(a.exact) || a.b.id - b.b.id);
}
export type Hits = ReturnType<typeof match>;
export function unique(h: Hits) {
  return h[0]?.exact && !h[1]?.exact && !h[1]?.conflict ? h[0] : undefined;
}

// Only fields extracted from the pinned checklist are approved for strict output.
export function official(b: Bird, strict: boolean): Bird {
  if (!strict || b.ioc) return b;
  return { id: b.id, family: b.family, en: b.en, la: b.la };
}

import ledger from "./reviewed.json";
export const concept = (b: Bird) =>
  b.ioc ? "ioc15.2:" + b.ioc : "av2026:" + b.id;
export type ScopeResult = {
  scope: "equal" | "broader" | "narrower" | "unknown";
  from: string;
  targets: { id: string; la: string; bird: Bird }[];
  evidence: string | null;
  url?: string;
  complete: boolean;
  equivalent: boolean;
};
export function compare(b: Bird): ScopeResult {
  const from = concept(b);
  const group = ledger.groups.find((g) =>
    (b.ioc ? g.ioc : g.av).some((r) => concept(r) === from && r.la === b.la),
  );
  if (!group)
    return {
      from,
      scope: "unknown",
      targets: [],
      evidence: null,
      complete: false,
      equivalent: false,
    };
  const dest: Bird[] = b.ioc ? group.av : group.ioc;
  const equivalent =
    group.equal &&
    group.complete &&
    group.av.length === 1 &&
    group.ioc.length === 1;
  return {
    from,
    scope: equivalent
      ? "equal"
      : group.equal
        ? "unknown"
        : dest.length > 1
          ? "broader"
          : "narrower",
    targets: dest.map((r) => ({
      id: concept(r),
      la: r.la,
      bird: r.zhNames ? { ...r, zh: r.zhNames.join(" ／ ") } : r,
    })),
    evidence: group.evidence,
    url: group.url,
    complete: group.complete,
    equivalent,
  };
}
export function output(
  source: Bird,
  cross: boolean,
  strict: boolean,
  region: string,
  fallback: boolean,
) {
  const edge = compare(source);
  const primary = cross
    ? edge.equivalent
      ? edge.targets[0].bird
      : undefined
    : official(source, strict);
  const text: Partial<Record<Lang, string>> = {};
  const origins: Partial<Record<Lang, Bird>> = {};
  const backup =
    !strict && fallback && primary && !primary.ioc && edge.equivalent
      ? cross
        ? source
        : edge.targets[0].bird
      : undefined;
  for (const l of langs) {
    if (l === "zh" && region) continue;
    const row = primary?.[l] ? primary : backup;
    if (row?.[l]) {
      text[l] = row[l];
      origins[l] = row;
    }
  }
  return { primary, text, origins, edge };
}
