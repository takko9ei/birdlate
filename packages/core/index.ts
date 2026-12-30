export const labels = {
  "zh-CN": "中文（大陆）",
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
    .flatMap((b) => {
      const choices = [
        ...input,
        ...(input.includes("en") ? ["old" as const] : []),
      ].filter((l) => b[l] && key(b[l]!).includes(q));
      const exact = choices.find((l) => key(b[l]!) === q);
      const via = exact ?? choices[0];
      return via ? [{ b, via, exact: !!exact }] : [];
    })
    .sort((a, b) => Number(b.exact) - Number(a.exact) || a.b.id - b.b.id);
}
export type Hits = ReturnType<typeof match>;
export function unique(h: Hits) {
  return h[0]?.exact && !h[1]?.exact ? h[0] : undefined;
}

// Only fields extracted from the pinned checklist are approved for strict output.
export function official(b: Bird, strict: boolean): Bird {
  if (!strict) return b;
  return { id: b.id, family: b.family, en: b.en, la: b.la };
}
