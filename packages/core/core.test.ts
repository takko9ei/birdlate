import { test, expect } from "vitest";
import { key, match, unique, langs } from ".";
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
  const c = { ...b, id: 2, ja: undefined, "zh-CN": "共" };
  expect(unique(match([b, c], "共", langs))).toBeUndefined();
  expect(unique(match([b, c], "共", ["ja"]))?.b.id).toBe(1);
  expect(match([b], "test", langs)).toHaveLength(1);
  expect(unique(match([b], "tes", langs))).toBeUndefined();
});
