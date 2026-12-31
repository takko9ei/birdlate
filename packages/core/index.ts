export const labels = {
  zh: "中文",
  ja: "日本語",
  en: "English",
  la: "学名",
};
export type Lang = keyof typeof labels;
export const langs = Object.keys(labels) as Lang[];
export type Bird = {
  peer?: Bird;
  proof?: string;
  id: number;
  family: string;
  en: string;
  la: string;
  local?: { code: string; concept: string; zh?: string; ja?: string };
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
      const values = (l: Lang) =>
        l === "zh" && b.zhNames ? b.zhNames : b[l] ? [b[l]!] : [];
      const choices = input.filter((l) =>
        values(l).some((v) => key(v).includes(q)),
      );
      const exact = choices.find((l) => values(l).some((v) => key(v) === q));
      const conflict =
        input.includes("zh") &&
        b.zhNames?.some(
          (name) =>
            name.includes("〔") &&
            name.split(/[〔〕，、]/).some((s) => key(s) === q),
        );
      const via = exact ?? (conflict ? "zh" : choices[0]);
      return via
        ? [
            {
              b,
              via,
              foreign: false,
              suggestion: false,
              exact: !!exact,
              conflict: !!conflict,
            },
          ]
        : [];
    })
    .sort((a, b) => Number(b.exact) - Number(a.exact) || a.b.id - b.b.id);
}
export type Hits = ReturnType<typeof match>;
export function unique(h: Hits) {
  return h[0]?.exact && !h[1]?.exact && !h[1]?.conflict ? h[0] : undefined;
}

// Only fields extracted from the pinned checklist are approved for strict output.
export function official(b: Bird, strict: boolean): Bird {
  if (b.ioc) return b;
  if (!strict && b.local) return { ...b, ...b.local };
  return {
    peer: b.peer,
    proof: b.proof,
    id: b.id,
    family: b.family,
    en: b.en,
    la: b.la,
  };
}

import ledger from "./reviewed.json";
export const concept = (b: Bird) =>
  b.ioc ? "ioc15.2:" + b.ioc : "av2026:" + b.id;
import partitions from "./scopes16.json";
type Link = "broader" | "narrower" | "unknown" | "overlap";
type Partition = {
  bird: Bird;
  code: string;
  units: string[];
  row: number;
  covered: boolean;
  links: { id: number; scope: string; shared: string[] }[];
};
const scopes = new Map<number, Partition>(
  partitions.map((n) => [n.bird.id, n]),
);
export type ScopeResult = {
  scope: "equal" | Link;
  from: string;
  targets: {
    id: string;
    la: string;
    bird: Bird;
    relation?: Link;
    proof?: string;
  }[];
  evidence: string | null;
  url?: string;
  complete: boolean;
  equivalent: boolean;
  decision?: boolean;
};
export function compare(b: Bird): ScopeResult {
  const from = concept(b);
  if (b.peer && b.proof) {
    const r = b.peer;
    const bird = r.zhNames ? { ...r, zh: r.zhNames.join(" ／ ") } : r;
    return {
      from,
      scope: "equal",
      equivalent: true,
      complete: true,
      targets: [{ id: concept(r), la: r.la, bird }],
      evidence:
        "Avibase " +
        b.proof +
        " · IOC 15.1 / AviList v2026 · Denis Lepage 2025 CC BY-NC 4.0",
      url: "https://avibase.bsc-eoc.org/avibase_data_bibliographic_2025_v1.jsp",
    };
  }
  const n = scopes.get(b.id);
  if (n && concept(n.bird) === from && n.bird.la === b.la) {
    const targets = n.links.map((link) => {
      const t = scopes.get(link.id)!;
      const r = t.bird;
      const bird = r.zhNames ? { ...r, zh: r.zhNames.join(" ／ ") } : r;
      return {
        id: concept(bird),
        la: r.la,
        bird,
        relation: link.scope as Link,
        proof: `目标 #${t.row} · ${t.code} · 共有 ${link.shared.length} / 目标 ${t.units.length} · ${link.shared.join("、")}`,
      };
    });
    const decision = ledger.groups.find(
      (g) => !g.equal && (b.ioc ? g.ioc : g.av).some((r) => r.id === b.id),
    );
    const scope: Link =
      !n.covered ||
      !targets.length ||
      targets.some((t) => t.relation === "unknown")
        ? "unknown"
        : targets.some((t) => t.relation === "overlap")
          ? "overlap"
          : targets[0].relation;
    return {
      from,
      targets,
      scope,
      equivalent: false,
      decision: !!decision,
      complete: n.covered,
      evidence: `${decision ? decision.evidence.replace("IOC 15.2", "GBIF IOC 15.1") + " · " : ""}输入 #${n.row} · ${n.code} · ${n.units.length} 个单元 · Avibase IOC 15.1 × AviList v2026`,
      url: "https://avibase.bsc-eoc.org/avibase_data_bibliographic_2025_v1.jsp",
    };
  }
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
  const target = cross
    ? edge.equivalent
      ? edge.targets[0].bird
      : undefined
    : // A derived reference must not invalidate a direct name in the selected
      // checklist. Keep the pre-existing collision guard for reviewed events.
      edge.decision && edge.targets.some((t) => key(t.la) === key(source.la))
      ? undefined
      : source;
  const primary = target && official(target, strict);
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

// Prefer the selected checklist. No name comparison is evidence of equality.
export function selectSource(direct: Hits, other: Hits): Hits {
  if (direct.some((h) => h.exact || h.conflict)) return direct;
  if (other.some((h) => h.exact || h.conflict) || !direct.length)
    return other.map((h) => ({ ...h, foreign: true }));
  return direct;
}

export function suggest(birds: Bird[], raw: string): Hits {
  const parts = key(raw).split(" ");
  if (parts.length < 2) return [];
  return birds.flatMap((b) => {
    const words = key(b.en).split(" ");
    if (
      words.length !== parts.length + 1 ||
      !words.some(
        (_, i) => words.filter((_, j) => j !== i).join(" ") === key(raw),
      )
    )
      return [];
    return [
      {
        b,
        via: "en" as const,
        foreign: false,
        suggestion: true,
        exact: false,
        conflict: false,
      },
    ];
  });
}
