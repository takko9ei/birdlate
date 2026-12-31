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

export type ScopeResult = {
  scope: "narrower" | "broader" | "unknown";
  from: string;
  targets: { id: string; la: string }[];
  evidence: string | null;
  equivalent: false;
};
// Explicit versioned edges only. These targets are references, never translation rows.
export function compare(b: Bird): ScopeResult {
  const from = b.ioc ? "ioc15.2:" + b.ioc : "av2026:" + b.id;
  const pair = [
    { id: "ioc15.2:Apus_affinis", la: "Apus affinis" },
    { id: "ioc15.2:Apus_nipalensis", la: "Apus nipalensis" },
  ];
  const merged = { id: "av2026:6004", la: "Apus affinis" };
  const evidence = "AviList v2026 · Decision summaries #8 · 2026-051 · lump";
  if (from === merged.id)
    return {
      from,
      scope: "broader",
      targets: pair,
      evidence,
      equivalent: false,
    };
  if (pair.some((t) => t.id === from))
    return {
      from,
      scope: "narrower",
      targets: [merged],
      evidence,
      equivalent: false,
    };
  return {
    from,
    scope: "unknown",
    targets: [],
    evidence: null,
    equivalent: false,
  };
}
