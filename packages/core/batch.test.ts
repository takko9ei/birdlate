import { expect, test } from "vitest";
import { split, tsv, result, rankHint } from "./batch";
import { match } from "./index";
test("preserves duplicates and blanks, escapes tabs and formulas", () => {
  const rows = split("a\r\n\r\na\n=1\t2\n");
  expect(rows.map((l) => l.raw)).toEqual(["a", "", "a", "=1\t2", ""]);
  expect(rows.map((l) => l.id)).toEqual([1, 2, 3, 4, 5]);
  expect(tsv(rows, ["la"], false).split("\n")[3]).toBe(
    "'=1\\t2\t\t无精确匹配\t",
  );
});
test("ambiguous and partial stay empty, strict hand pick cannot add unapproved translations", () => {
  const b = { id: 11, en: "abc", la: "test", zh: "示例", family: "test" };
  const line = {
    ...split("abc")[0],
    hits: match([b, { ...b, id: 12 }], "abc", ["en"]),
  };
  expect(result(line, ["la"], true).names).toEqual([""]);
  expect(result({ ...line, pick: 11 }, ["zh", "la"], true).names).toEqual([
    "",
    "test",
  ]);
  expect(
    result({ ...line, hits: match([b], "ab", ["en"]) }, ["la"], false).names,
  ).toEqual([""]);
});
test("shape is only a hint for unmatched scientific-only input", () => {
  const raw = "Falco peregrinus anatum";
  expect(rankHint(raw, ["en", "la"])).toBe("");
  expect(rankHint("Falco peregrinus", ["la"])).toBe("");
  expect(rankHint("Ara macao × Ara militaris", ["la"])).toBe("疑似杂交组合");
  expect(result(split(raw)[0], ["la"], true, ["la"]).names).toEqual([""]);
  expect(result(split(raw)[0], ["la"], true).state).toBe("无精确匹配");
});
