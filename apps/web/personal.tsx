import { normalized } from "./preferences";
import { useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import { labels, type Hits } from "../../packages/core";
import {
  capacity,
  decode,
  empty,
  encode,
  entry,
  identity,
  maxBytes,
  plan,
  recentKey,
  remember,
  type Data,
  type Entry,
  type Library,
} from "../../packages/core/personal";
import { db, user, usePrefs, save } from "./preferences";
import type { Generation } from "../../packages/storage/pack";
import s from "./ui.module.css";
type Section = "favorites" | "history" | "backup";
const titles = { favorites: "收藏", history: "历史", backup: "备份与恢复" };
async function get(): Promise<Library> {
  return (await db.get("personal")) ?? empty;
}
async function data(): Promise<Data> {
  const options = await db.get("options");
  return {
    app: "BirdLate",
    schema: 1,
    library: await get(),
    options: options ? normalized(options) : usePrefs.getState().options,
  };
}
export function usePersonal(
  hit: Hits[number] | undefined,
  raw: string,
  selected: boolean,
  pack?: Generation & { sparse?: boolean },
) {
  const { options } = usePrefs();
  const [lib, set] = useState(empty),
    [error, warn] = useState("");
  useEffect(() => {
    const sub = liveQuery(get).subscribe({
      next: set,
      error: () => warn("个人库无法读取，请检查站点存储。"),
    });
    return () => sub.unsubscribe();
  }, []);
  const { custom, checkUpdates, ...settings } = options;
  const item: Entry | undefined =
    hit && pack && !!hit.b.ioc === settings.ioc
      ? {
          raw,
          when: Date.now(),
          settings,
          selected,
          via: hit.via,
          conceptId: hit.b.ioc ?? String(hit.b.id),
          release: hit.b.ioc ? "IOC 15.1" : "AviList v2026",
          packageVersion: pack.version,
          packageSha: pack.sha,
          ...(pack.sparse && !settings.ioc ? { sparse: true } : {}),
          names: {
            zh: hit.b.zh ?? null,
            ja: hit.b.ja ?? null,
            en: hit.b.en,
            la: hit.b.la,
          },
        }
      : undefined;
  async function update(fn: (l: Library) => Library) {
    try {
      await user.transaction("rw", db, async () => {
        const l = await get();
        const next = fn(l);
        if (next !== l) await db.put(next, "personal");
      });
      warn("");
    } catch {
      warn("未保存，请检查本地空间。");
    }
  }
  const signature = item ? JSON.stringify({ ...item, when: 0 }) : "";
  useEffect(() => {
    if (!item || !lib.record) return;
    const timer = setTimeout(
      () =>
        void update((l) =>
          l.record
            ? { ...l, history: remember(l.history, entry.parse(item)) }
            : l,
        ),
      450,
    );
    return () => clearTimeout(timer);
  }, [signature]);
  const saved =
    !!item && lib.favorites.some((e) => identity(e) === identity(item));
  function toggle() {
    if (!item) return;
    void update((l) => {
      const rest = l.favorites.filter((e) => identity(e) !== identity(item));
      if (!saved && rest.length !== l.favorites.length) return l;
      return { ...l, favorites: saved ? rest : [entry.parse(item), ...rest] };
    });
  }
  return { lib, error, update, saved, toggle, item };
}
type Props = {
  personal: ReturnType<typeof usePersonal>;
  pack?: Generation & { sparse?: boolean };
  clear: (s?: string) => void;
};
export function Notebook({ personal, pack, clear }: Props) {
  const { lib, error, update } = personal;
  const [section, show] = useState<Section>("favorites"),
    [limit, more] = useState(15);
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div>
      <button
        className={s.notebook}
        onClick={() => dialog.current?.showModal()}
      >
        收藏与历史
      </button>
      {error && <small role="alert">{error}</small>}
      <dialog
        onClose={() => show("favorites")}
        ref={dialog}
        className={s.book}
        aria-label="个人记录"
      >
        <div className={s.flex}>
          {(Object.keys(titles) as Section[]).map((k) => (
            <button
              key={k}
              aria-pressed={section === k}
              onClick={() => {
                show(k);
                more(15);
              }}
            >
              {titles[k]}
            </button>
          ))}
          <button
            aria-label="关闭个人记录"
            onClick={() => dialog.current?.close()}
          >
            关闭
          </button>
        </div>
        {section === "backup" ? (
          <Backup clear={clear} />
        ) : (
          <>
            {section === "history" ? (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={lib.record}
                    onChange={(e) => {
                      const record = e.target.checked;
                      void update((l) => ({ ...l, record }));
                    }}
                  />
                  记录最近 {capacity} 条已确认查询
                </label>
                <button
                  disabled={!lib.history.length}
                  onClick={() => {
                    if (confirm("清空查询历史？收藏将保留。"))
                      void update((l) => ({ ...l, history: [] }));
                  }}
                >
                  清空历史
                </button>
              </>
            ) : (
              <p>按名录和版内 ID 收藏，同一对象只保留一份快照。</p>
            )}
            {!lib[section].length && <p>暂无{titles[section]}</p>}
            {lib[section].slice(0, limit).map((e) => {
              const id = section === "favorites" ? identity : recentKey;
              const compatible =
                !!pack &&
                pack.sha === e.packageSha &&
                (e.settings.ioc || !!pack.sparse === !!e.sparse) &&
                pack.version === e.packageVersion;
              return (
                <section key={id(e)} className={s.note}>
                  <b>{e.raw}</b>
                  <small> · {new Date(e.when).toLocaleString()}</small>
                  <p>
                    {identity(e)} · {e.packageVersion}
                    {e.sparse ? " + Sparse 2026" : ""} ·{" "}
                    {compatible
                      ? "保存时快照"
                      : "仅快照 · 数据包不可用或已变化，待复核"}
                  </p>
                  {e.settings.out.map((l) => (
                    <div key={l}>
                      <small>{labels[l]}　</small>
                      <span lang={l}>{e.names[l] ?? "当时缺名"}</span>
                    </div>
                  ))}
                  <small>
                    {e.selected ? "手选候选" : "精确查询"} ·{" "}
                    {e.settings.strict ? "严格" : "日常"} ·{" "}
                    {e.settings.input.map((k) => labels[k]).join("、")}
                  </small>
                  <div className={s.flex}>
                    {compatible && (
                      <button
                        onClick={() => {
                          save(e.settings);
                          dialog.current?.close();
                          clear(e.raw);
                        }}
                      >
                        按原输入重查
                      </button>
                    )}
                    <button
                      onClick={() =>
                        void update((l) => ({
                          ...l,
                          [section]: l[section].filter((x) => id(x) !== id(e)),
                        }))
                      }
                    >
                      {section === "favorites" ? "取消收藏" : "删除历史"}
                    </button>
                  </div>
                </section>
              );
            })}
            {lib[section].length > limit && (
              <button onClick={() => more(limit + 15)}>查看更多</button>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}
function Backup({ clear }: Pick<Props, "clear">) {
  const [preview, set] = useState<{ base: Data; incoming: Data }>(),
    [replace, overwrite] = useState(false),
    [message, msg] = useState(""),
    [busy, lock] = useState(false);
  async function run(action: () => Promise<void>) {
    lock(true);
    msg("");
    set(undefined);
    overwrite(false);
    try {
      await action();
    } catch {
      msg("操作失败，未修改记录。请检查备份版本、格式、校验码及存储空间。");
    } finally {
      lock(false);
    }
  }
  const read = () => user.transaction("r", db, data);
  async function download() {
    const url = URL.createObjectURL(
      new Blob([await encode(await read())], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "BirdLate-0.6.json";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function inspect(file: File) {
    if (file.size > maxBytes) throw Error();
    const incoming = await decode(
      new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      ),
    );
    set({ incoming, base: await read() });
  }
  async function apply() {
    if (!preview) return;
    const next = await user.transaction("rw", db, async () => {
      const current = await data();
      if (JSON.stringify(current) !== JSON.stringify(preview.base))
        throw Error();
      const result = plan(current, preview.incoming, replace);
      await db.bulkPut(
        [result.library, result.options],
        ["personal", "options"],
      );
      return result;
    });
    usePrefs.setState({ options: next.options, temporary: false });
    clear();
    msg("恢复完成");
  }
  function counts(d: Data) {
    return (
      "收藏 " +
      d.library.favorites.length +
      " · 历史 " +
      d.library.history.length +
      " · 自定义组合 " +
      d.options.custom.length
    );
  }
  return (
    <fieldset disabled={busy}>
      <p>
        备份包含原查询、名称快照及偏好，不含鸟名包。明文 JSON
        仅在本机处理，请妥善保管。
      </p>
      <button onClick={() => void run(download)}>导出 JSON</button>
      <p>只导入可信的 BirdLate 备份（最多 32 MiB）。校验码不能证明文件来源。</p>
      <input
        type="file"
        aria-label="选择备份"
        accept=".json,application/json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void run(() => inspect(f));
        }}
      />
      {preview && (
        <>
          <p>本机 · {counts(preview.base)}</p>
          <p>
            备份 · {counts(preview.incoming)} · 历史记录
            {preview.incoming.library.record ? "开启" : "关闭"} ·{" "}
            {preview.incoming.options.ioc ? "IOC" : "AviList"} ·{" "}
            {preview.incoming.options.out.map((l) => labels[l]).join("、")}
          </p>
          <p>
            默认合并去重，保留本机偏好、同名组合和已有记录，按时间从新到旧补足历史空位。
          </p>
          <label>
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => overwrite(e.target.checked)}
            />
            覆盖全部个人数据和偏好
          </label>
          <button
            onClick={() => {
              if (
                !replace ||
                confirm("将删除本机现有个人数据，改用备份。确定覆盖？")
              )
                void run(apply);
            }}
          >
            {replace ? "确认覆盖" : "合并恢复"}
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </fieldset>
  );
}
