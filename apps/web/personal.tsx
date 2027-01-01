import { normalized } from "./preferences";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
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
const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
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
  const [searches, search] = useState({ favorites: "", history: "" });
  const term =
    section === "backup" ? "" : searches[section].trim().toLowerCase();
  const records =
    section === "backup"
      ? []
      : lib[section].filter(
          (e) =>
            !term ||
            [e.raw, ...Object.values(e.names)].some((v) =>
              v?.toLowerCase().includes(term),
            ),
        );
  const launch = useRef<HTMLButtonElement | null>(null);
  const backup = useRef<{ cancelPreview: () => boolean }>(null);
  const replay = useRef(false);
  const [session, begin] = useState(0);

  return (
    <div>
      {(["favorites", "history"] as const).map((k) => (
        <button
          key={k}
          onClick={(event) => {
            launch.current = event.currentTarget;
            replay.current = false;
            begin((x) => x + 1);
            show(k);
            more(15);
            dialog.current?.showModal();
            if (dialog.current) dialog.current.scrollTop = 0;
            requestAnimationFrame(() =>
              dialog.current
                ?.querySelector<HTMLButtonElement>("button[aria-pressed=true]")
                ?.focus(),
            );
          }}
        >
          {k === "favorites" ? "收藏" : "记录"}
        </button>
      ))}
      {error && <small role="alert">{error}</small>}
      <dialog
        onCancel={(event) => {
          if (section === "backup" && backup.current?.cancelPreview())
            event.preventDefault();
        }}
        onClose={() => {
          if (!replay.current) launch.current?.focus({ preventScroll: true });
          more(15);
        }}
        ref={dialog}
        className={s.book + " " + s.journal}
        aria-label="个人记录"
      >
        <div className={s.flex}>
          {(Object.keys(titles) as Section[]).map((k) => (
            <button
              key={k}
              aria-pressed={section === k}
              onClick={() => {
                show(k);
                if (dialog.current) dialog.current.scrollTop = 0;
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
        <div hidden={section !== "backup"}>
          <Backup key={session} ref={backup} clear={clear} />
        </div>
        {section !== "backup" && (
          <>
            <div className={s.indexBar}>
              {lib[section].length > 0 && (
                <label>
                  筛选{titles[section]}
                  <input
                    type="search"
                    aria-label={"筛选" + titles[section]}
                    placeholder="原查询或保存的名称"
                    value={searches[section]}
                    onChange={(e) => {
                      search({ ...searches, [section]: e.target.value });
                      more(15);
                    }}
                  />
                </label>
              )}
              <small role="status">{records.length} 条</small>
            </div>
            {section === "history" ? (
              <details>
                <summary>历史设置 · {lib.record ? "记录中" : "已暂停"}</summary>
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
              </details>
            ) : null}
            {term && !records.length && !!lib[section].length && (
              <p>
                没有符合的记录。
                <button onClick={() => search({ ...searches, [section]: "" })}>
                  清除筛选
                </button>
              </p>
            )}
            {!lib[section].length && (
              <p>
                暂无{titles[section]}
                {section === "favorites" &&
                  "。查到鸟名后，点「收藏此鸟」保存当时的名称。"}
              </p>
            )}
            {records.slice(0, limit).map((e) => {
              const id = section === "favorites" ? identity : recentKey;
              const compatible =
                !!pack &&
                pack.sha === e.packageSha &&
                (e.settings.ioc || !!pack.sparse === !!e.sparse) &&
                pack.version === e.packageVersion;
              const date = new Date(e.when);
              const release = e.release === "IOC 15.2" ? "IOC 15.1" : e.release;
              const via = e.via === "old" ? "en" : e.via;
              return (
                <section key={section + id(e)} className={s.note}>
                  <div className={s.noteTitle}>
                    <h3 lang={via}>{e.raw}</h3>
                    <time dateTime={date.toISOString()}>
                      {dateFormat.format(date)} · {release}
                    </time>
                  </div>
                  {!compatible && (
                    <p className={s.review}>
                      待复核 · 数据包不可用或已变化，仅显示保存时快照。
                    </p>
                  )}
                  <dl>
                    {e.settings.out.map((l) =>
                      l === via && e.raw === e.names[l] ? null : (
                        <div key={l}>
                          <dt>{labels[l]}</dt>
                          <dd lang={e.names[l] ? l : "zh"}>
                            {e.names[l] ?? "当时缺名"}
                          </dd>
                        </div>
                      ),
                    )}
                  </dl>
                  <details>
                    <summary>保存时快照</summary>
                    <p>
                      {release} · {e.packageVersion}
                      {e.sparse ? " + Sparse 2026" : ""} ·{" "}
                      {date.toLocaleString("zh-CN")}
                      <br />
                      {identity(e)}
                      {e.release === "IOC 15.2" && "（旧记录标注 15.2）"}
                      <br />
                      {e.selected ? "手选候选" : "精确查询"} · {labels[via]} ·{" "}
                      {e.settings.strict ? "严格" : "日常"}
                      <br />
                      输入 · {e.settings.input.map((k) => labels[k]).join("、")}
                      <br />
                      输出 · {e.settings.out.map((k) => labels[k]).join("、")}
                    </p>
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
                  </details>
                  <div className={s.flex}>
                    {compatible && (
                      <button
                        onClick={() => {
                          replay.current = true;
                          save(e.settings);
                          dialog.current?.close();
                          clear(e.raw);
                        }}
                      >
                        按原输入重查
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
            {records.length > limit && (
              <button onClick={() => more(limit + 15)}>查看更多</button>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}
class StalePreview extends Error {}
function Backup({
  clear,
  ref,
}: Pick<Props, "clear"> & { ref: Ref<{ cancelPreview: () => boolean }> }) {
  const [preview, set] = useState<{
      base: Data;
      incoming: Data;
      name: string;
      merged?: string;
    }>(),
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
    } catch (err) {
      msg(
        err instanceof StalePreview
          ? "本机记录已变化，未修改记录。请重新选择文件核对。"
          : "操作失败，未修改记录。请检查备份版本、格式、校验码及存储空间。",
      );
    } finally {
      lock(false);
    }
  }
  const fileInput = useRef<HTMLInputElement>(null);
  const previewTitle = useRef<HTMLHeadingElement>(null);
  function cancelPreview() {
    if (!preview || busy) return false;
    set(undefined);
    overwrite(false);
    fileInput.current?.focus();
    return true;
  }
  useImperativeHandle(ref, () => ({ cancelPreview }));
  useEffect(() => {
    if (preview && !busy && previewTitle.current?.getClientRects().length)
      previewTitle.current.focus();
  }, [preview, busy]);
  const read = () => user.transaction("r", db, data);
  async function download() {
    const url = URL.createObjectURL(
      new Blob([await encode(await read())], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download =
      "BirdLate-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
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
    const base = await read();
    let merged: string | undefined;
    try {
      merged = counts(plan(base, incoming, false));
    } catch {
      // A valid backup can exceed collection limits when merged.
    }
    set({ incoming, base, name: file.name, merged });
  }
  async function apply() {
    if (!preview) return;
    const next = await user.transaction("rw", db, async () => {
      const current = await data();
      if (JSON.stringify(current) !== JSON.stringify(preview.base))
        throw new StalePreview();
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
      {!preview && (
        <>
          {" "}
          <h3>备份到文件</h3>
          <p>明文 JSON 含原查询、名称快照和偏好，不含鸟名包。请妥善保管。</p>
          <button onClick={() => void run(download)}>导出 JSON</button>
        </>
      )}
      <h3>从文件恢复</h3>
      <p id="backup-help">
        先预览，确认后写入。仅选可信的 BirdLate 备份（最多 32
        MiB）。校验码不能证明来源。
      </p>
      <label className={s.fileAction}>
        选择备份
        <input
          type="file"
          ref={fileInput}
          aria-describedby="backup-help"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void run(() => inspect(f));
          }}
        />
      </label>
      {preview && (
        <>
          <h3 ref={previewTitle} tabIndex={-1}>
            恢复预览 · <bdi>{preview.name}</bdi>
          </h3>
          <p>本机 · {counts(preview.base)}</p>
          <p>
            备份 · {counts(preview.incoming)} · 历史记录
            {preview.incoming.library.record ? "开启" : "关闭"} ·{" "}
            {preview.incoming.options.ioc ? "IOC" : "AviList"} ·{" "}
            {preview.incoming.options.out.map((l) => labels[l]).join("、")}
          </p>
          <div className={s.outcome} aria-live="polite">
            {replace ? (
              <p className={s.review}>
                覆盖后 · {counts(preview.incoming)}
                。只保留备份中的记录、组合和偏好。本机独有的内容将丢失。
              </p>
            ) : preview.merged ? (
              <>
                <p>
                  <b>合并后 · {preview.merged}</b>
                </p>
                <p>
                  保留本机偏好、同名组合和已有记录。去重后按新到旧补足历史空位。
                </p>
              </>
            ) : (
              <p className={s.review}>
                无法安全合并，请检查收藏和组合数量。请先导出本机备份。
              </p>
            )}
          </div>
          <label>
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => overwrite(e.target.checked)}
            />
            覆盖全部个人数据和偏好
          </label>
          <div className={s.flex}>
            <button
              data-primary
              disabled={!replace && !preview.merged}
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
            <button onClick={cancelPreview}>取消预览</button>
          </div>
        </>
      )}
      <p role="status">{busy ? "正在处理…" : message}</p>
    </fieldset>
  );
}
