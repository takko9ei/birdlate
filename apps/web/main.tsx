import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import Dexie from "dexie";
import {
  labels,
  langs,
  unique,
  type Hits,
  type Lang,
} from "../../packages/core";
import styles from "./ui.module.css";
import meta from "./meta.json";
const user = new Dexie("BirdLate-user");
user.version(1).stores({ prefs: "" });
const prefs = user.table("prefs");
const usePrefs = create<{ out: Lang[] }>(() => ({ out: langs }));
function save(out: Lang[]) {
  if (out.length) {
    usePrefs.setState({ out });
    void prefs.put(out, "out");
  }
}
const worker = new Worker(
  new URL("../../packages/storage/search.ts", import.meta.url),
  { type: "module" },
);
function App() {
  const { out } = usePrefs();
  const [raw, setRaw] = useState(""),
    [input, setInput] = useState<Lang[]>(langs),
    [hits, setHits] = useState<Hits>([]),
    [picked, pick] = useState<number>(),
    [zoom, setZoom] = useState<Lang>(),
    [ready, setReady] = useState(false),
    [offline, setOffline] = useState(false),
    [error, fail] = useState(false),
    [notice, msg] = useState(""),
    [manual, setManual] = useState(""),
    [tab, setTab] = useState(false),
    [persist, setPersist] = useState(false);
  const seq = useRef(0),
    field = useRef<HTMLInputElement>(null),
    ime = useRef(false),
    dialog = useRef<HTMLDialogElement>(null);
  function reset() {
    seq.current++;
    setHits([]);
    pick(undefined);
    msg("");
    setManual("");
  }
  function change(s: string) {
    if (raw === s) return;
    reset();
    setRaw(s);
  }
  function check() {
    setOffline(false);
    const sw = navigator.serviceWorker?.controller;
    if (!sw) return;
    const c = new MessageChannel();
    c.port1.onmessage = (e) => {
      setOffline(e.data);
      c.port1.close();
    };
    sw.postMessage({ asset: import.meta.url }, [c.port2]);
  }
  useEffect(() => {
    prefs
      .get("out")
      .then((v) => {
        if (v?.length) usePrefs.setState({ out: v });
      })
      .catch(() => fail(true));
    navigator.storage
      ?.persist?.()
      .then(setPersist)
      .catch(() => {});
    worker.onmessage = ({ data: d }) => {
      if (d.id && seq.current !== d.id) return;
      if (d.error) {
        fail(true);
        setReady(false);
        return;
      }
      if (d.ready) {
        setReady(true);
        check();
      } else setHits(d.hits);
    };
    worker.onerror = () => fail(true);
    worker.postMessage({});
    navigator.serviceWorker?.addEventListener("controllerchange", check);
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k" && !dialog.current?.open) {
        e.preventDefault();
        field.current?.focus();
      }
    });
  }, []);
  useEffect(() => {
    if (ready && raw.trim())
      worker.postMessage({ id: ++seq.current, raw, input });
  }, [raw, input, ready]);
  const hit = hits.find((h) => h.b.id === picked) ?? unique(hits),
    b = hit?.b;
  const shown = out.filter((l) => b?.[l]);
  async function copy(text: string) {
    setManual("");
    try {
      await navigator.clipboard.writeText(text);
      msg("已复制 · " + text.split(/[\t\n]/).length + " 行");
    } catch {
      msg("请手动复制");
      setManual(text);
    }
  }
  function move(n: number) {
    if (zoom)
      setZoom(shown[(shown.indexOf(zoom) + n + shown.length) % shown.length]);
  }
  return (
    <div className={styles.app}>
      <header>
        <strong>
          <img src="/192.png" width="36" alt="" />
          BirdLate
        </strong>
        <small>AviList v2026 · 200 种样例</small>
      </header>
      <main>
        <section>
          <h1>鸟名互译</h1>
          <div className={styles.search}>
            <input
              ref={field}
              type="search"
              aria-label="搜索鸟名"
              placeholder="输入鸟名或学名"
              maxLength={180}
              defaultValue=""
              onCompositionStart={() => (ime.current = true)}
              onCompositionEnd={(e) => {
                ime.current = false;
                change(e.currentTarget.value);
              }}
              onChange={(e) => {
                if (!ime.current) change(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || ime.current) return;
                if (e.key === "Escape") {
                  e.preventDefault();
                  if (picked) pick(undefined);
                  else {
                    e.currentTarget.value = "";
                    change("");
                  }
                }
                if (e.key === "ArrowDown")
                  document
                    .querySelector<HTMLButtonElement>("[data-candidate]")
                    ?.focus();
              }}
            />
            <button
              onClick={() => {
                field.current!.value = "";
                change("");
                field.current!.focus();
              }}
            >
              清空
            </button>
          </div>
          <h3>显示名称</h3>
          <div className={styles.flex}>
            {langs.map((l) => (
              <button
                key={l}
                aria-pressed={out.includes(l)}
                onClick={() =>
                  save(
                    out.includes(l) ? out.filter((v) => v !== l) : [...out, l],
                  )
                }
              >
                {labels[l]}
              </button>
            ))}
          </div>
          <details>
            <summary>
              搜索范围 ·{" "}
              {input.length === 4
                ? "自动"
                : input.map((l) => labels[l]).join("、")}
            </summary>
            {langs.map((l) => (
              <label key={l}>
                <input
                  type="checkbox"
                  checked={input.includes(l)}
                  onChange={() => {
                    reset();
                    setInput(
                      input.includes(l)
                        ? input.length === 1
                          ? langs
                          : input.filter((x) => x !== l)
                        : [...input, l],
                    );
                  }}
                />
                {labels[l]}
              </label>
            ))}
            <button
              onClick={() => {
                reset();
                setInput(langs);
              }}
            >
              搜索所有语言
            </button>
            <label>
              <input
                type="checkbox"
                checked={tab}
                onChange={() => setTab(!tab)}
              />
              整组用制表符分隔
            </label>
          </details>
          {!b && hits.length > 0 && (
            <>
              <h3>请选择候选 · {hits.length}</h3>
              {hits.map(({ b, via }) => (
                <button
                  data-candidate
                  key={b.id}
                  onKeyDown={(e) => {
                    const el = e.currentTarget;
                    if (e.key === "ArrowDown")
                      (el.nextElementSibling as HTMLElement)?.focus();
                    if (e.key === "ArrowUp")
                      (el.previousElementSibling?.matches("button")
                        ? (el.previousElementSibling as HTMLElement)
                        : field.current
                      )?.focus();
                    if (e.key === "Escape") field.current?.focus();
                  }}
                  onClick={() => pick(b.id)}
                >
                  {b[via]}
                  <small>
                    种 · {b.la} · {b.family}
                  </small>
                </button>
              ))}
            </>
          )}
        </section>
        <article aria-live="polite">
          {error ? (
            <p>本地数据不可用，请检查空间并联网刷新。</p>
          ) : !ready ? (
            <p>正在校验并准备名称包…</p>
          ) : !b ? (
            <>
              <h2>
                {!raw.trim()
                  ? "试查一个鸟名"
                  : hits.length
                    ? "等待选择"
                    : "样例范围内暂无匹配"}
              </h2>
              <p>
                英文和学名各 200 种，中日名仅红尾水鸲。
                {input.length < 4 && "当前已限定搜索语言。"}
              </p>
              <div className={styles.flex}>
                {["红尾水鸲", "かわびたき", "Common Kingfisher"].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      field.current!.value = s;
                      change(s);
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {picked && (
                <button onClick={() => pick(undefined)}>返回候选</button>
              )}
              <small>
                种 · {b.family} ·
                {hit.via === "old"
                  ? "英文旧名命中 · 规格 B，年代待核"
                  : hit.exact
                    ? "精确命中"
                    : "已选候选"}
              </small>
              {out.map((l) => (
                <div key={l} className={styles.row}>
                  <div>
                    <small>{labels[l]}</small>
                    <h2 lang={l}>{b[l] ?? "样例缺名"}</h2>
                  </div>
                  {b[l] && (
                    <>
                      <button
                        aria-label={"复制" + labels[l]}
                        onClick={() => copy(b[l]!)}
                      >
                        复制
                      </button>
                      <button
                        aria-label={"放大" + labels[l]}
                        onClick={() => {
                          setZoom(l);
                          dialog.current?.showModal();
                        }}
                      >
                        放大
                      </button>
                      <details>
                        <summary>出处</summary>
                        {l === "en" || l === "la" ? (
                          <>
                            AviList Core Team 2026 · 种 #{b.id} ·{" "}
                            {l === "en"
                              ? "ENGLISH NAME: AVILIST"
                              : "SCIENTIFIC NAME"}{" "}
                            ·{" "}
                            <a href="https://doi.org/10.2173/avilist.v2026">
                              原表
                            </a>
                          </>
                        ) : (
                          "BirdLate v2.0 场景 B · 私人示例，地区名录待核"
                        )}
                      </details>
                    </>
                  )}
                </div>
              ))}
              <button
                disabled={!shown.length}
                aria-pressed="true"
                onClick={() =>
                  copy(shown.map((l) => b[l]).join(tab ? "\t" : "\n"))
                }
              >
                复制整组{shown.length < out.length ? "（跳过缺名）" : ""}
              </button>{" "}
              {notice}
              {manual && (
                <textarea
                  readOnly
                  value={manual}
                  onFocus={(e) => e.target.select()}
                />
              )}
            </>
          )}
        </article>
      </main>
      <footer>
        <details>
          <summary>
            {ready && offline && !error ? "✓ 离线就绪" : "离线未就绪"} ·{" "}
            {meta.version} · 中日英及学名
          </summary>
          <p>
            持久化存储{persist ? "已获准" : "未确认"} · {meta.size} B ·
            主屏幕入口请另行自检，断网关闭后重开试查。
          </p>
          <button onClick={() => location.reload()}>重新加载并自检</button>
          <p>
            AviList Core Team. 2026.{" "}
            <a href="https://www.avilist.org/checklist/v2026/">
              AviList: The Global Avian Checklist, v2026
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>{" "}
            · 节选并建立索引。中日名和旧名另取自需求示例。
          </p>
        </details>
      </footer>
      <dialog
        ref={dialog}
        onClose={() => setZoom(undefined)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") move(1);
          if (e.key === "ArrowLeft") move(-1);
        }}
      >
        {zoom && b && (
          <>
            <button onClick={() => dialog.current?.close()}>关闭</button>
            <h1 lang={zoom} onClick={() => dialog.current?.close()}>
              {b[zoom]}
            </h1>
            {zoom !== "la" && <i>{b.la}</i>}
            <p>
              <button onClick={() => move(-1)}>← 上一个</button>{" "}
              <button onClick={() => move(1)}>下一个 →</button>
            </p>
          </>
        )}
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
