import { parse, replace, loadLayer, type Layer } from "./sparse";
import { approved, type Transfer } from "./portable";
import meta from "../../apps/web/meta.json";
import {
  Reader,
  legacyGeneration,
  slots,
  stage,
  commit,
  withWriter,
  collect,
  type Slots,
  type Generation,
} from "./pack";
import {
  match,
  selectSource,
  suggest,
  official,
  key,
  langs,
  unique,
  output,
  type Bird,
  type Lang,
  type Hits,
} from "../core";
function bucket(token: string) {
  let n = 0;
  for (const c of token) n = (n * 31 + c.codePointAt(0)!) % 4096;
  return "ioc:" + n;
}
function engine(db: Reader, layer?: Layer) {
  async function read(token: string, ioc: boolean) {
    const k = ioc ? bucket(token) : token;
    const row = await db.gram(k, ioc);
    if (ioc) return row?.entries?.[token];
    const extra = layer?.grams.get(token);
    if (!extra) return row;
    if (!row) return extra;
    if (extra.words) {
      const words: Record<string, number[]> = { ...row.words };
      for (const [k, v] of Object.entries(extra.words))
        words[k] = [...(words[k] ?? []), ...v];
      return { key: token, words } as typeof row;
    }
    return { ...row, ids: [...(row.ids ?? []), ...(extra.ids ?? [])] };
  }
  // Old AV snapshots could store unverified supplements inline. Always project
  // the approved fields before matching, even after a legacy rollback.
  const project = (b: Bird) => {
    if (b.ioc) return b;
    const local = layer?.byId.get(b.id);
    return official(local ? { ...b, local } : b, false);
  };
  async function verify(ids: number[], raw: string, input: Lang[]) {
    return match(
      (await db.birds(ids)).filter((x): x is Bird => !!x).map(project),
      raw,
      input,
    );
  }
  async function search(raw: string, input: Lang[], cursor = 0, ioc = false) {
    const q = key(raw);
    if (!q) return { hits: [] };
    // Check the full exact bucket first, regardless of page size or input language.
    const chars = Array.from(q);
    const words = (await read("=" + chars.slice(0, 2).join(""), ioc))?.words;
    if (words && Object.hasOwn(words, q)) {
      const hits = (await verify([...new Set(words[q])], raw, input)).filter(
        (h) => h.exact || h.conflict,
      );
      if (hits.length) return { hits };
    }
    const tokens = [
      ...new Set(
        Array.from({ length: Math.max(1, chars.length - 1) }, (_, i) =>
          chars.slice(i, i + 2).join(""),
        ),
      ),
    ];
    const locales = input;
    const candidates = new Set<number>();
    for (const l of locales) {
      const lists = (
        await Promise.all(
          tokens.map(async (t) => (await read(l + ":" + t, ioc))?.ids ?? []),
        )
      ).sort((a, b) => a.length - b.length);
      let ids = lists[0];
      for (const list of lists.slice(1)) {
        if (!ids.length) break;
        const s = new Set(list);
        ids = ids.filter((x) => s.has(x));
      }
      for (const id of ids) candidates.add(id);
    }
    const ids = [...candidates].sort((a, b) => a - b);
    const hits: Hits = [];
    for (let i = cursor; i < ids.length; i += 48) {
      for (const hit of await verify(ids.slice(i, i + 48), raw, input)) {
        if (hits.length === 40) return { hits, next: ids.indexOf(hit.b.id, i) };
        hits.push(hit);
      }
    }
    return { hits };
  }
  const recent = new Map<string, Hits>();
  async function one(raw: string, input: Lang[], cursor = 0, ioc = false) {
    const k = JSON.stringify([key(raw), input, ioc]);
    if (!cursor && recent.has(k)) return { hits: recent.get(k)! };
    const result = await search(raw, input, cursor, ioc);
    if (!cursor && result.hits.length === 1 && result.hits[0].exact) {
      if (recent.size >= 64) recent.delete(recent.keys().next().value!);
      recent.set(k, result.hits);
    }
    return result;
  }
  async function exactBatch(
    lines: string[],
    input: Lang[],
    ioc: boolean,
    progress: (n: number) => void,
  ) {
    const keys = lines.map(key);
    const tokens = [
      ...new Set(
        keys
          .filter(Boolean)
          .map((q) => "=" + Array.from(q).slice(0, 2).join("")),
      ),
    ];
    if (ioc)
      tokens.sort((a, b) =>
        bucket(a) < bucket(b) ? -1 : bucket(a) > bucket(b) ? 1 : 0,
      );
    const exact = new Map<string, number[]>();
    const wanted = new Set(keys);
    async function tick(n: number) {
      progress(n);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    // Keep only requested keys. Read index blocks and concept blocks in storage order.
    for (let i = 0; i < tokens.length; i += 64) {
      await tick(Math.floor((45 * i) / tokens.length));
      await Promise.all(
        tokens.slice(i, i + 64).map(async (token) => {
          const words = (await read(token, ioc))?.words;
          if (words)
            for (const [word, ids] of Object.entries(words))
              if (wanted.has(word)) exact.set(word, ids);
        }),
      );
    }
    const ids = [...new Set([...exact.values()].flat())].sort((a, b) => a - b);
    const records = new Map<number, Bird>();
    for (let i = 0; i < ids.length; i += 128) {
      await tick(45 + Math.floor((45 * i) / ids.length));
      for (const bird of await db.birds(ids.slice(i, i + 128))) {
        if (!bird) throw Error();
        records.set(bird.id, project(bird));
      }
    }
    const results: Hits[] = [];
    for (let i = 0; i < keys.length; i++) {
      if (i % 128 === 0) await tick(90 + Math.floor((10 * i) / keys.length));
      const q = keys[i];
      results.push(
        match(
          [...new Set(exact.get(q))].map((id) => records.get(id)!),
          q,
          input,
        ).filter((h) => h.exact || h.conflict),
      );
    }
    return results;
  }

  async function query(
    raw: string,
    input: Lang[],
    cursor = 0,
    ioc = false,
    foreignPage = false,
  ) {
    if (cursor) {
      const r = await one(raw, input, cursor, foreignPage ? !ioc : ioc);
      return {
        ...r,
        hits: r.hits.map((h) => ({ ...h, foreign: foreignPage })),
      };
    }
    const a = await one(raw, input, 0, ioc);
    if (a.hits.some((h) => h.exact || h.conflict)) return a;
    const b = await one(raw, input, 0, !ioc);
    const hits = selectSource(a.hits, b.hits);
    if (hits.length) return { hits, next: hits[0].foreign ? b.next : a.next };
    // Bounded spelling suggestions, verified against the spelling in the name table.
    const words = key(raw).split(" ");
    if (
      input.includes("en") &&
      words.length >= 2 &&
      words.every((w) => /^[a-z]+$/.test(w))
    ) {
      const term = words.reduce((x, y) => (x.length > y.length ? x : y));
      for (const list of [ioc, !ioc]) {
        const found = await one(term, ["en"], 0, list);
        const candidates = suggest(
          found.hits.map((h) => h.b),
          raw,
        );
        if (candidates.length)
          return {
            hits: candidates.map((h) => ({ ...h, foreign: list !== ioc })),
          };
      }
    }
    return { hits: [] };
  }
  async function batch(
    lines: string[],
    input: Lang[],
    ioc: boolean,
    progress: (n: number) => void,
  ) {
    const results = await exactBatch(lines, input, ioc, (n) =>
      progress(Math.floor(n * 0.7)),
    );
    const missing = results.flatMap((r, i) =>
      !r.length && key(lines[i]) ? [i] : [],
    );
    if (missing.length) {
      const other = await exactBatch(
        missing.map((i) => lines[i]),
        input,
        !ioc,
        (n) => progress(70 + Math.floor(n * 0.3)),
      );
      missing.forEach((i, j) => (results[i] = selectSource([], other[j])));
    }
    return results;
  }
  return { gen: db.gen, query, batch, db, layer };
}
async function probe(reader: Reader) {
  const { query } = engine(reader);
  for (const [raw, id] of [
    ["Somali Ostrich", 4],
    ["Stilpnia cayana", 33692],
  ] as const) {
    if (unique((await query(raw, langs)).hits)?.b.id !== id)
      throw Error("AviList 自检失败");
  }
  for (const raw of ["ルリビタキ", "红胁蓝尾鸲"]) {
    if (
      unique((await query(raw, langs, 0, true)).hits)?.b.ioc !==
      "Tarsiger_cyanurus"
    )
      throw Error("IOC 自检失败");
  }
  if (!(await query("Ostrich", langs)).hits.length)
    throw Error("局部查名自检失败");
}
async function open(g: Generation, full = false) {
  const reader = new Reader(g);
  await reader.verify(full);
  await probe(reader);
  return reader;
}
let active: ReturnType<typeof engine> | undefined;
let controller: AbortController | undefined;
let release: (() => void) | undefined;
const channel =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("BirdLate-pack-v4-catalog")
    : undefined;
channel?.addEventListener("message", () => {
  if (active && !controller) void manage("boot");
});
async function publish(
  before: Slots,
  reader: Reader,
  previous?: Generation,
  note = "",
) {
  const state = { active: reader.gen, previous };
  const changed = before.active?.id !== reader.gen.id;
  if (changed) await commit(before, state);
  if (navigator.locks && reader.gen.id !== active?.gen.id) {
    const prior = release;
    const pin = new Promise<void>((resolve) => {
      release = resolve;
    });
    void navigator.locks.request(
      "BirdLate-pin-" + reader.gen.id,
      { mode: "shared" },
      () => pin,
    );
    prior?.();
  }
  let layer: Layer,
    layerError = false;
  try {
    layer = await loadLayer();
  } catch {
    layerError = true;
  }
  active = engine(reader, layer);
  postMessage({ ready: true, state, note, sparse: !!layer, layerError });
  if (changed) channel?.postMessage(reader.gen.id);
}
async function manage(
  action: string,
  request?: Transfer,
  destination?: string,
) {
  if (controller) return;
  const ctrl = (controller = new AbortController());
  postMessage({
    phase:
      action === "verify"
        ? "正在完整校验"
        : action === "install"
          ? "正在下载"
          : "正在检查本机数据",
    loaded: 0,
  });
  const requested = active?.gen.id;
  try {
    await withWriter(async () => {
      const before = await slots();
      ctrl.signal.throwIfAborted();
      const { active: current, previous } = before;
      if (request && current?.id !== request.expected) {
        if (current)
          return publish(
            before,
            await open(current),
            previous,
            "其他页面已切换，请重新预览",
          );
        active = undefined;
        throw Error("本地数据已移除，请重新预览");
      }

      if (requested && current && requested !== current.id) {
        return publish(
          before,
          await open(current),
          previous,
          "其他页面已切换，已同步当前版本",
        );
      }
      if (action === "rollback") {
        if (!previous) throw Error("没有可回退版本");
        if (destination && previous.id !== destination)
          throw Error("上一副本已变化，请重新确认");

        const older = await open(previous, true);
        return publish(before, older, current, "已回退并完整校验");
      }
      if (action !== "install") {
        if (current) {
          try {
            const found = await open(current, action === "verify");
            return publish(
              before,
              found,
              previous,
              action === "verify" ? "完整校验通过" : "",
            );
          } catch {
            active = undefined;
            if (previous) {
              try {
                const older = await open(previous, true);
                return publish(
                  before,
                  older,
                  undefined,
                  "原包损坏，已恢复上一个可用版本",
                );
              } catch {}
            }
            throw Error("本地数据不可用，请重新下载");
          }
        }
        try {
          const old = await open(legacyGeneration);
          return publish(
            before,
            old,
            undefined,
            "已保留 0.4 数据包，可以更新索引",
          );
        } catch {}
      }
      if (action === "verify") throw Error("没有可用的本地包");
      if (action === "boot" && navigator.onLine === false)
        throw Error("本机缺少数据包。可联网重试，或在数据与离线中导入本地包");
      await collect(before);
      const estimate = await navigator.storage
        ?.estimate?.()
        .catch(() => undefined);
      if (
        estimate?.quota !== undefined &&
        estimate.quota - (estimate.usage ?? 0) <
          (request ? approved(request.header).bytes : meta.size)
      )
        throw Error("空间不足，请预留至少 17.1 MB");
      postMessage({
        phase: request?.file ? "读取本地包" : "正在下载",
        loaded: 0,
      });
      const staged = await stage(ctrl, probe, request);
      await publish(
        before,
        staged,
        active?.gen ?? previous,
        action === "boot" ? "" : "安装完成，完整校验通过",
      );
    });
  } catch (e) {
    const reason =
      e instanceof Error
        ? e.name === "AbortError"
          ? "已取消"
          : e.name === "QuotaExceededError"
            ? "空间不足"
            : e.message
        : "安装失败";
    postMessage({ problem: reason, usable: !!active });
  } finally {
    controller = undefined;
    if (reloadLayer) {
      reloadLayer = false;
      void manage("boot");
    }
  }
}
let job = 0;
let importing = false;
let reloadLayer = false;
const localChanges =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("birdlate-sparse-v1")
    : undefined;
if (localChanges)
  localChanges.onmessage = () => {
    if (!controller) void manage("boot");
    else reloadLayer = true;
  };
// Read a small window from the active generation, then verify against the
// same query path as typing. No raw search text or private labels in storage.
async function examples(
  db: ReturnType<typeof engine>,
  seed: number,
  input: Lang[],
  ioc: boolean,
  targetIOC: boolean,
) {
  const blocks = meta.chunks.filter(
    (c) => c.table === "birds" && c.ioc === ioc,
  );
  const block = blocks[seed % blocks.length];
  const start =
    Number(block.first) +
    (Math.floor(seed / blocks.length) %
      Math.max(1, Number(block.last) - Number(block.first) - 128));
  const birds = await db.db.birds(
    Array.from({ length: 128 }, (_, i) => start + i),
  );
  const result: { lang: Lang; text: string }[] = [];
  const used = new Set<number>();
  for (let pass = 0; pass < 4 && result.length < 4; pass++) {
    for (const lang of input) {
      if (result.length === 4 || db !== active) return result;
      for (const b of birds) {
        if (!b || used.has(b.id)) continue;
        const names = ioc ? b : b.peer;
        const local = db.layer?.byId.get(b.id);
        const text =
          lang === "zh"
            ? (local?.zh ?? names?.zhNames?.[0])
            : lang === "ja"
              ? (local?.ja ?? names?.ja)
              : b[lang];
        if (!text || text.length > 30 || text.includes("〔")) continue;
        used.add(b.id);
        const hit = unique((await db.query(text, input, 0, ioc)).hits);
        if (!hit || (hit.b.id !== b.id && hit.b.peer?.id !== b.id)) continue;
        if (!output(hit.b, !!hit.b.ioc !== targetIOC, false, "", false).primary)
          continue;
        result.push({ lang, text });
        break;
      }
    }
  }
  return result;
}
self.onmessage = async ({ data }) => {
  if (data.examples) {
    const pinned = active;
    if (pinned?.gen.id !== data.gen || !pinned) return;
    try {
      const rows = await examples(
        pinned,
        data.seed,
        data.input,
        data.ioc,
        data.targetIOC,
      );
      if (pinned === active) postMessage({ examples: data.examples, rows });
    } catch {
      postMessage({ examples: data.examples, rows: [] });
    }
    return;
  }
  if (data.layer) {
    if (importing) return;
    importing = true;
    try {
      const rows = data.file ? await parse(data.file) : undefined;
      await replace(rows);
      localChanges?.postMessage("refresh");
      if (controller) {
        reloadLayer = true;
        postMessage({ layerStatus: "本机名称已变更，正在等待数据包检查完成" });
        return;
      }
      await manage("boot");
      if (!!active?.layer !== !!rows) {
        postMessage({
          layerStatus: "变更已保存，当前入口未确认，请重新打开检查",
        });
        return;
      }
      postMessage({ layerStatus: rows ? "本地名称已导入" : "本地名称已移除" });
    } catch (e) {
      postMessage({
        layerFailed: true,
        layerStatus:
          e instanceof Error && e.message.startsWith("请选择")
            ? e.message
            : "操作失败，请检查文件版本、浏览器支持和存储空间",
      });
    } finally {
      importing = false;
    }
    return;
  }
  const { id, raw, input, cursor, ioc, action } = data;
  if (data.batch) {
    const batch = data.batch;
    job = batch;
    if (!data.lines) return;
    const pinned = active;
    const start = performance.now();
    try {
      if (!pinned || pinned.gen.id !== data.gen) throw Error();
      function progress(percent: number) {
        if (job !== batch || active !== pinned) throw Error();
        postMessage({ batch, percent });
      }
      const rows = await pinned.batch(data.lines, input, ioc, progress);
      progress(100);
      postMessage({ batch, rows, ms: Math.round(performance.now() - start) });
    } catch {
      if (job === batch) postMessage({ batch, failed: true });
    }
    return;
  }
  if (action === "cancel") {
    controller?.abort();
    return;
  }
  if (!id) {
    await manage(action ?? "boot", data.transfer, data.destination);
    return;
  }
  const pinned = active;
  if (!pinned) return;
  try {
    const result = await pinned.query(
      raw,
      input,
      cursor,
      ioc,
      data.foreignPage,
    );
    if (active === pinned) postMessage({ id, cursor, ...result });
  } catch {
    if (active === pinned) {
      active = undefined;
      postMessage({
        problem: "本地数据不可用，请完整校验或重新下载",
        usable: false,
      });
    }
  }
};
