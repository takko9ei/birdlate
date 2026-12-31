import { expect, test } from "vitest";
import {
  type Entry,
  type Data,
  remember,
  encode,
  decode,
  empty,
  plan,
  entry,
} from "./personal";
const e: Entry = {
  raw: "合成",
  when: 1,
  conceptId: "1",
  release: "AviList v2026",
  packageVersion: "dual-1",
  packageSha: "a".repeat(64),
  settings: {
    input: ["en"],
    out: ["ja", "en"],
    tab: true,
    strict: true,
    ioc: false,
  },
  via: "en",
  selected: true,
  names: { zh: null, ja: null, en: "example", la: "test" },
};
const data: Data = {
  app: "BirdLate",
  schema: 1,
  options: { ...e.settings, custom: [{ name: "sample", out: ["la"] }] },
  library: { ...empty, favorites: [e] },
};
test("bounded chronological dedup", () => {
  let h: Entry[] = [];
  for (let i = 1; i <= 101; i++)
    h = remember(h, { ...e, when: i, raw: String(i) });
  expect(h).toHaveLength(100);
  expect(h[99].when).toBe(2);
  expect(remember(h, { ...e, raw: "2", when: 105 })[0].when).toBe(105);
});
test("merge retains settings and prior snapshot, overwrite restores all", () => {
  const other: Data = {
    ...data,
    options: { ...data.options, tab: false },
    library: { record: false, history: [e], favorites: [{ ...e, when: 3 }] },
  };
  expect(plan(data, other, false)).toEqual({
    ...data,
    library: { ...data.library, history: [e] },
  });
  expect(plan(data, other, true)).toEqual(other);
});
test("strict backup rejects inconsistent identity and damage", async () => {
  const file = await encode(data);
  expect(await decode(file)).toEqual(data);
  await expect(decode(file.replace("合成", "变更"))).rejects.toThrow();
  await expect(
    encode({ ...data, library: { ...empty, favorites: [e, e] } }),
  ).rejects.toThrow();
  for (const bad of [
    { release: "IOC 15.2" },
    { when: -1 },
    { extra: true },
    { via: "ja" },
    { settings: { ...e.settings, out: ["en", "en"] } },
  ])
    expect(entry.safeParse({ ...e, ...bad }).success).toBe(false);
});
test("local name snapshots round-trip without an embedded matrix", async () => {
  const saved: Entry = {
    ...e,
    sparse: true,
    names: { ...e.names, ja: "テスト" },
  };
  const backup = { ...data, library: { ...empty, favorites: [saved] } };
  expect(await decode(await encode(backup))).toEqual(backup);
  expect(remember([e], saved)).toHaveLength(2);
  expect(entry.safeParse({ ...saved, rows: [saved.names] }).success).toBe(
    false,
  );
});
