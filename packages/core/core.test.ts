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
    old: "test",
    ja: "共",
  };
  const c = { ...b, id: 2, ja: undefined, zh: "共" };
  expect(unique(match([b, c], "共", langs))).toBeUndefined();
  expect(unique(match([b, c], "共", ["ja"]))?.b.id).toBe(1);
  expect(match([b], "test", langs)).toHaveLength(1);
  expect(unique(match([b], "tes", langs))).toBeUndefined();
});
test("strict excludes scenario fields including aliases", () => {
  const b = { id: 2, family: "f", la: "A b", en: "New", ja: "名", old: "Old" };
  expect(official(b, true)).toEqual({
    id: 2,
    family: "f",
    la: "A b",
    en: "New",
  });
  expect(official(b, false)).toEqual(b);
  expect(match([b], "Old", ["ja", "la"])).toEqual([]);
  expect(match([b], "Old", ["en"])[0].via).toBe("old");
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
