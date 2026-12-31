import { test, expect } from "vitest";
import { key, match, unique, langs, official } from ".";
import vectors from "../../tests/fixtures/keys.json";
test.each(vectors)("%s", (a, b) => expect(key(a)).toBe(b));
test("synthetic homonyms and aliases", () => {
  const b = {
    id: 1,
    family: "f",
    la: "X y",
    en: "test",

    ja: "共",
  };
  const c = { ...b, id: 2, ja: undefined, zh: "共" };
  expect(unique(match([b, c], "共", langs))).toBeUndefined();
  expect(unique(match([b, c], "共", ["ja"]))?.b.id).toBe(1);
  expect(match([b], "test", langs)).toHaveLength(1);
  expect(unique(match([b], "tes", langs))).toBeUndefined();
});
test("legacy supplements never appear", () => {
  const b = { id: 2, family: "f", la: "A b", en: "New", ja: "名", old: "Old" };
  expect(official(b, true)).toEqual({
    id: 2,
    family: "f",
    la: "A b",
    en: "New",
  });
  expect(official(b, false)).toEqual(official(b, true));
  expect(match([b], "Old", ["ja", "la"])).toEqual([]);
  expect(match([b], "Old", ["en"])).toEqual([]);
});
import { compare } from ".";
test("directional 2:1 scope, no scientific string inference", () => {
  const av = {
    id: 6004,
    en: "Little Swift",
    family: "Apodidae",
    la: "Apus affinis",
  };
  const r = compare(av);
  expect(r.scope).toBe("broader");
  expect(r.targets).toHaveLength(2);
  for (const t of r.targets) {
    const q = compare({ ...av, ioc: t.id.split(":")[1], la: t.la });
    expect(q.scope).toBe("narrower");
    expect(q.targets[0].id).toBe(r.from);
    expect(q.equivalent).toBe(false);
  }
  expect(compare({ ...av, id: 9 }).scope).toBe("unknown");
});
import { output } from ".";
test("private additions respect strict and regional boundaries", () => {
  const source = {
    id: 1,
    en: "Example",
    la: "Example test",
    family: "example",
    local: { code: "fixture", concept: "synthetic", zh: "测试", ja: "テスト" },
  };
  expect(output(source, false, false, "", true).text.zh).toBe("测试");
  expect(output(source, false, true, "", true).text.ja).toBeUndefined();
  expect(output(source, false, false, "香港", true).text.zh).toBeUndefined();
  expect(output(source, true, false, "", true).text).toEqual({});
});
