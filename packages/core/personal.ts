import { z } from "zod";
export const capacity = 100;
export const maxBytes = 32 * 1024 * 1024;
const language = z.enum(["zh", "ja", "en", "la"]);
const list = z
  .array(language)
  .min(1)
  .max(4)
  .refine((a) => new Set(a).size === a.length);
const config = z.strictObject({
  input: list,
  out: list,
  strict: z.boolean(),
  ioc: z.boolean(),
  tab: z.boolean(),
});
const text = z
  .string()
  .min(1)
  .max(512)
  .refine((s) => !!s.trim());
const preset = z.strictObject({
  name: text.refine(
    (s) =>
      s.length <= 24 &&
      s === s.trim() &&
      !["中日", "中日英", "资料整理"].includes(s),
  ),
  out: list,
});
const options = config.extend({
  checkUpdates: z.boolean().optional(),
  custom: z
    .array(preset)
    .max(1000)
    .refine((a) => new Set(a.map((p) => p.name)).size === a.length),
});
export const entry = z
  .strictObject({
    raw: text.refine((s) => s.length <= 180),
    conceptId: text,
    release: z.enum(["IOC 15.1", "IOC 15.2", "AviList v2026"]),
    packageVersion: z.string().regex(/^dual-[1-9][0-9]{0,5}$/),
    sparse: z.literal(true).optional(),
    packageSha: z.string().regex(/^[a-f0-9]{64}$/),
    settings: config,
    when: z.number().int().positive().max(8640000000000000),
    selected: z.boolean(),
    via: z.enum(["zh", "ja", "en", "la", "old"]),
    names: z.strictObject({
      zh: text.nullable(),
      ja: text.nullable(),
      en: text,
      la: text,
    }),
  })
  .refine(
    (e) =>
      e.settings.ioc === e.release.startsWith("IOC ") &&
      (e.settings.ioc
        ? /^[A-Za-z0-9_.:-]+$/.test(e.conceptId)
        : /^[1-9][0-9]*$/.test(e.conceptId)) &&
      e.settings.input.includes(e.via === "old" ? "en" : e.via),
  );
export type Entry = z.infer<typeof entry>;
export type Options = z.infer<typeof options>;
export const identity = (e: Entry) =>
  (e.release === "IOC 15.2" ? "IOC 15.1" : e.release) + "#" + e.conceptId;
export const recentKey = (e: Entry) =>
  JSON.stringify([identity(e), e.raw, e.packageSha, !!e.sparse]);
export const newest = (a: Entry, b: Entry) => b.when - a.when;
function entries(limit: number, id: (e: Entry) => string) {
  return z
    .array(entry)
    .max(limit)
    .refine((a) => new Set(a.map(id)).size === a.length);
}
const library = z.strictObject({
  record: z.boolean(),
  favorites: entries(23000, identity),
  history: entries(capacity, recentKey),
});
export type Library = z.infer<typeof library>;
export const empty: Library = { record: true, favorites: [], history: [] };
export function remember(history: Entry[], item: Entry) {
  return [item, ...history.filter((e) => recentKey(e) !== recentKey(item))]
    .sort(newest)
    .slice(0, capacity);
}
const payload = z.strictObject({
  app: z.literal("BirdLate"),
  schema: z.literal(1),
  options,
  library,
});
const backup = payload.extend({ sha256: z.string().regex(/^[0-9a-f]{64}$/) });
export type Data = z.infer<typeof payload>;
async function checksum(data: Data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}
export async function encode(data: Data) {
  const valid = payload.parse(data);
  const result = JSON.stringify({ ...valid, sha256: await checksum(valid) });
  if (new TextEncoder().encode(result).length > maxBytes)
    throw Error("备份超过 32 MiB");
  return result;
}
export async function decode(raw: string): Promise<Data> {
  if (new TextEncoder().encode(raw).length > maxBytes) throw Error("文件过大");
  const value = JSON.parse(raw);
  if (
    value?.library?.favorites?.length > 23000 ||
    value?.library?.history?.length > capacity ||
    value?.options?.custom?.length > 1000
  )
    throw Error("条数超限");
  const { sha256, ...data } = backup.parse(value);
  if ((await checksum(data)) !== sha256) throw Error("校验失败");
  return data;
}
function combine<T>(local: T[], incoming: T[], id: (v: T) => string) {
  const keys = new Set(local.map(id));
  return [...local, ...incoming.filter((v) => !keys.has(id(v)))];
}
export function plan(local: Data, incoming: Data, replace: boolean): Data {
  if (replace) return incoming;
  const a = local.library,
    b = incoming.library;
  // Keep every local record. Fill the remaining history slots from newest imports.
  return payload.parse({
    ...local,
    library: {
      record: a.record,
      favorites: combine(a.favorites, b.favorites, identity).sort(newest),
      history: combine(a.history, [...b.history].sort(newest), recentKey)
        .slice(0, capacity)
        .sort(newest),
    },
    options: {
      ...local.options,
      custom: combine(
        local.options.custom,
        incoming.options.custom,
        (p) => p.name,
      ),
    },
  });
}
