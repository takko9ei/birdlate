import { test, expect } from "vitest";
import { compare, output, concept, type Bird } from "./index";
import data from "./reviewed.json";
test("reviewed groups are reversible with no implicit equality", () => {
  for (const group of data.groups) {
    for (const bird of [...group.av, ...group.ioc]) {
      const edge = compare(bird);
      expect(edge.complete).toBe(true);
      expect(edge.equivalent).toBe(group.equal);
      for (const { bird: other } of edge.targets) {
        const back = compare(other);
        expect(back.targets.map((t) => t.id)).toContain(concept(bird));
        expect(back.scope).toBe(
          {
            broader: "narrower",
            narrower: "broader",
            equal: "equal",
            overlap: "overlap",
            unknown: "unknown",
          }[edge.scope],
        );
      }
      for (const strict of [true, false]) {
        const r = output(bird, true, strict, "", true);
        if (!group.equal) expect(r.text).toEqual({});
        else expect(r.text.la).toBe(edge.targets[0].la);
      }
    }
  }
});
test("independent 2026 Willet split yields both candidates and no default translation", () => {
  const b = {
    id: 105911,
    la: "Tringa semipalmata",
    family: "Scolopacidae",
    en: "Willet",
    ioc: "Tringa_semipalmata",
  };
  const { text, edge } = output(b, true, true, "", true);
  expect(text).toEqual({});
  expect(edge.scope).toBe("broader");
  expect(edge.targets.map((t) => t.bird.en).sort()).toEqual([
    "Prairie Willet",
    "Saltmarsh Willet",
  ]);
});
test("unreviewed lookalikes, source changes, region and strict fallback", () => {
  const b: Bird = {
    id: 27897,
    la: "Tarsiger cyanurus",
    family: "Muscicapidae",
    en: "Red-flanked Bluetail",
  };
  for (const bad of [
    { ...b, id: 888 },
    { ...b, la: "Different concept" },
  ])
    expect(output(bad, true, false, "", true).text).toEqual({});
  const r = output(b, false, false, "", true);
  expect(r.text.ja).toBe("ルリビタキ");
  expect(r.origins.ja?.ioc).toBe("Tarsiger_cyanurus");
  for (const region of ["中国大陆", "香港", "台湾"])
    expect(output(b, true, false, region, true).text.zh).toBeUndefined();
  expect(output(b, false, true, "", true).text.ja).toBeUndefined();
  expect(output(b, false, false, "", false).text.ja).toBeUndefined();
});

import partition from "./scopes16.json";
test("partition links reverse by pair and never authorize cross-list fields", () => {
  const reverse = {
    broader: "narrower",
    narrower: "broader",
    unknown: "unknown",
    overlap: "overlap",
  };
  let edges = 0;
  for (const { bird } of partition) {
    const e = compare(bird);
    expect(e.equivalent).toBe(false);
    for (const t of e.targets) {
      edges++;
      const back = compare(t.bird).targets.find((x) => x.id === concept(bird));
      expect(back?.relation).toBe(reverse[t.relation!]);
    }
    for (const strict of [false, true]) {
      const r = output(bird, true, strict, "", true);
      expect(r.primary).toBeUndefined();
      expect(r.text).toEqual({});
    }
  }
  expect(edges).toBe(682);
});
