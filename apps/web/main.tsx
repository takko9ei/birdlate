import { rankHint } from "../../packages/core/batch";
import { useShell } from "./shell";
import { Updates } from "./updates";
import { Batch } from "./batch";
import { Notebook, usePersonal } from "./personal";
import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { usePrefs, save, restore, Combinations } from "./preferences";
import { Scope, Range, House, Evidence } from "./evidence";
import { official, key, output } from "../../packages/core";
import {
  labels,
  langs,
  unique,
  type Hits,
  type Lang,
} from "../../packages/core";
import styles from "./ui.module.css";
import type { Slots } from "../../packages/storage/pack";
import meta from "./meta.json";
const worker = new Worker(
  new URL("../../packages/storage/search.ts", import.meta.url),
  { type: "module" },
);
function App() {
  const {
    options: { out, input, strict, tab, ioc },
    temporary,
  } = usePrefs();
  const [target, aim] = useState("same"),
    [region, area] = useState(""),
    [fallback, allow] = useState(false);
  const cross = target !== "same" && (target === "ioc") !== ioc;
  const special = cross || !!region || (fallback && !strict);
  const [state, setState] = useState<Slots>({}),
    [phase, setPhase] = useState("正在准备"),
    [status, setStatus] = useState(""),
    [problem, setProblem] = useState("");
  function manage(action: string) {
    worker.postMessage({ action });
  }
  const [raw, setRaw] = useState(""),
    [composing, setComposing] = useState(false),
    [next, setNext] = useState<number>(),
    [loaded, setLoaded] = useState(0),
    [hits, setHits] = useState<Hits>([]),
    [picked, pick] = useState<number>(),
    [zoom, setZoom] = useState<Lang>(),
    [ready, setReady] = useState(false),
    [error, fail] = useState(false),
    [notice, msg] = useState(""),
    [manual, setManual] = useState(""),
    [persist, setPersist] = useState("检查中");
  const seq = useRef(0),
    field = useRef<HTMLInputElement>(null),
    ime = useRef(false),
    opener = useRef<HTMLButtonElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  function reset() {
    seq.current++;
    setNext(undefined);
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
  const {
    offline,
    updated,
    check,
    state: shell,
    retry,
  } = useShell(import.meta.url);
  useEffect(() => {
    void restore();
    if (!navigator.storage?.persist) setPersist("浏览器不支持");
    else
      navigator.storage
        .persist()
        .then((ok) => setPersist(ok ? "已获准" : "未获准，浏览器可能清理数据"))
        .catch(() => setPersist("申请失败"));
    worker.onmessage = ({ data: d }) => {
      if (d.batch) return;
      if (d.id && seq.current !== d.id) return;
      if (d.phase) {
        fail(false);
        setPhase(d.phase);
        setProblem("");
        setStatus("");
        if (d.loaded === 0) setLoaded(0);
        return;
      }
      if (d.problem) {
        setPhase("");
        setProblem(d.problem);
        setReady(d.usable);
        fail(!d.usable);
        if (!d.usable) reset();
        return;
      }
      if (d.loaded) {
        setLoaded(d.loaded);
        return;
      }
      if (d.error) {
        fail(true);
        setReady(false);
        return;
      }
      if (d.ready) {
        setPhase("");
        setStatus(d.note);
        setProblem("");
        fail(false);
        reset();
        setState(d.state);
        setReady(true);
        check();
      } else {
        setHits((prev) => (d.cursor ? [...prev, ...d.hits] : d.hits));
        setNext(d.next);
      }
    };
    worker.onerror = () => {
      fail(true);
      setReady(false);
      setPhase("");
      setProblem("查询服务未启动，请刷新");
    };
    worker.postMessage({});
    window.addEventListener("keydown", (e) => {
      if (
        !ime.current &&
        (e.ctrlKey || e.metaKey) &&
        e.key === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        field.current?.focus();
      }
    });
  }, []);
  useEffect(() => {
    if (!composing && ready && raw.trim())
      worker.postMessage({ id: ++seq.current, raw, input, ioc });
  }, [raw, input, ready, composing, ioc, state]);
  const hit = hits.find((h) => h.b.id === picked) ?? unique(hits),
    b = hit ? official(hit.b, strict) : undefined;
  const pack = ready ? state.active : undefined;
  const personal = usePersonal(
    hit && b && !composing && !special ? { ...hit, b } : undefined,
    raw,
    picked !== undefined,
    pack,
  );
  useEffect(() => {
    msg("");
    setManual("");
  }, [strict, out, tab, target, region, fallback]);
  const resolved = hit
    ? output(hit.b, cross, strict, region, fallback)
    : undefined;
  const relation = resolved?.edge;
  const names = resolved?.text ?? {};
  const shown = out.filter((l) => names[l]);
  useEffect(() => {
    const d = dialog.current;
    if (zoom && names[zoom] && resolved?.primary) {
      if (!d?.open) d?.showModal();
    } else if (d?.open) d.close();
  }, [zoom, names, resolved]);
  function back() {
    pick(undefined);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLButtonElement>(`[data-candidate="${picked}"]`)
        ?.focus(),
    );
  }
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
    <div
      className={styles.app}
      onKeyDown={(e) => {
        if (
          e.key !== "Escape" ||
          e.defaultPrevented ||
          e.nativeEvent.isComposing ||
          ime.current ||
          document.querySelector("dialog[open]")
        )
          return;
        const el = e.target as HTMLElement;
        const detail = el.closest<HTMLDetailsElement>("details[open]");
        if (detail && !el.matches("select")) {
          e.preventDefault();
          detail.open = false;
          detail.querySelector("summary")?.focus();
        } else if (picked && !detail) back();
      }}
    >
      <header>
        <strong>
          <img src={import.meta.env.BASE_URL + "192.png"} width="36" alt="" />
          BirdLate
        </strong>
        <Notebook
          personal={personal}
          pack={pack}
          clear={(value = "") => {
            aim("same");
            area("");
            allow(false);
            field.current!.value = value;
            reset();
            setRaw(value);
            if (value) field.current!.focus();
          }}
        />
        <select
          aria-label="查询名录"
          value={ioc ? "ioc" : "av"}
          onChange={(e) => {
            reset();
            save({ ioc: e.target.value === "ioc" });
          }}
        >
          <option value="av">AviList v2026</option>
          <option value="ioc">IOC 15.2 · 中日英</option>
        </select>
        <Batch worker={worker} gen={pack?.id} />
      </header>
      {updated && (
        <p role="status">
          新版应用已缓存，请完成当前操作后刷新。
          <button onClick={() => location.reload()}>刷新应用</button>
        </p>
      )}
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
              onCompositionStart={() => {
                ime.current = true;
                seq.current++;
                setComposing(true);
              }}
              onCompositionEnd={(e) => {
                ime.current = false;
                setComposing(false);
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
                if (
                  e.key === "ArrowDown" &&
                  document.querySelector("[data-candidate]")
                ) {
                  e.preventDefault();
                  document
                    .querySelector<HTMLButtonElement>("[data-candidate]")
                    ?.focus();
                }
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
          <div className={styles.languages} role="group" aria-label="显示名称">
            {langs.map((l) => (
              <button
                key={l}
                lang={l === "la" ? "zh" : l}
                disabled={out.length === 1 && out.includes(l)}
                aria-pressed={out.includes(l)}
                onClick={() =>
                  save({
                    out: out.includes(l)
                      ? out.filter((v) => v !== l)
                      : [...out, l],
                  })
                }
              >
                {labels[l]}
              </button>
            ))}
          </div>
          <div className={styles.settings}>
            <Combinations />
            {temporary && <p>偏好仅本次有效，无法读写设置。</p>}
            <details>
              <summary>
                搜索范围 ·{" "}
                {input.length === 4
                  ? "自动"
                  : input.map((l) => labels[l]).join("、")}
              </summary>
              <p>
                输入名录由页顶“查询名录”选择。下列三项仅用于本页单条核对，批量按输入名录查询。
              </p>
              <label>
                目标名录
                <select
                  aria-label="目标名录"
                  value={target}
                  onChange={(e) => aim(e.target.value)}
                >
                  <option value="same">跟随输入</option>
                  <option value="av">AviList v2026</option>
                  <option value="ioc">IOC 15.2</option>
                </select>
              </label>
              <label>
                中文地区
                <select
                  aria-label="中文地区"
                  value={region}
                  onChange={(e) => area(e.target.value)}
                >
                  <option value="">未分地区</option>
                  {["中国大陆", "香港", "台湾"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={fallback}
                  disabled={strict}
                  onChange={(e) => allow(e.target.checked)}
                />
                允许 IOC 等范围补缺（仅日常）
              </label>
              <h3>输入语言</h3>
              {langs.map((l) => (
                <label key={l}>
                  <input
                    type="checkbox"
                    disabled={input.length === 1 && input.includes(l)}
                    checked={input.includes(l)}
                    onChange={() => {
                      reset();
                      save({
                        input: input.includes(l)
                          ? input.filter((x) => x !== l)
                          : [...input, l],
                      });
                    }}
                  />
                  {labels[l]}
                </label>
              ))}
              <button
                onClick={() => {
                  reset();
                  save({ input: [...langs] });
                }}
              >
                搜索所有语言
              </button>
              <label>
                <input
                  type="checkbox"
                  checked={strict}
                  onChange={() => save({ strict: !strict })}
                />
                严格模式 · 只输出当前名录有据名称
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={tab}
                  onChange={() => save({ tab: !tab })}
                />
                整组用制表符分隔
              </label>
            </details>
          </div>
          {special && (
            <p>
              单条核对 · {ioc ? "IOC 15.2" : "AviList v2026"} →{" "}
              {(cross ? !ioc : ioc) ? "IOC 15.2" : "AviList v2026"} {region} ·
              暂不写入收藏与历史{" "}
              <button
                onClick={() => {
                  aim("same");
                  area("");
                  allow(false);
                }}
              >
                返回普通查询
              </button>
            </p>
          )}
          {strict && (
            <p>
              {(cross ? !ioc : ioc)
                ? "严格模式 · IOC 原表"
                : "严格模式 · IOC 补名及旧名仅供搜索"}
            </p>
          )}
          {!b && hits.length > 0 && (
            <>
              <h3>
                请选择候选 · {hits.length}
                {next ? "＋" : ""}
              </h3>
              {hits.map(({ b, via }) => (
                <button
                  data-candidate={b.id}
                  key={b.id}
                  onKeyDown={(e) => {
                    const el = e.currentTarget;
                    if (["ArrowUp", "ArrowDown", "Escape"].includes(e.key))
                      e.preventDefault();
                    if (e.key === "ArrowDown")
                      (el.nextElementSibling as HTMLElement)?.focus();
                    if (e.key === "ArrowUp")
                      (el.previousElementSibling?.matches("button")
                        ? (el.previousElementSibling as HTMLElement)
                        : field.current
                      )?.focus();
                    if (e.key === "Escape") field.current?.focus();
                  }}
                  onClick={() => {
                    pick(b.id);
                    requestAnimationFrame(() =>
                      document.getElementById("result")?.focus(),
                    );
                  }}
                >
                  <span lang={via === "old" ? "en" : via}>{b[via]}</span>
                  <small>
                    种 · <i lang="la">{b.la}</i> · {b.family}
                    <Range bird={b} />
                  </small>
                </button>
              ))}
              {next && (
                <button
                  onClick={() => {
                    worker.postMessage({
                      id: ++seq.current,
                      raw,
                      input,
                      cursor: next,
                      ioc,
                    });
                    setNext(undefined);
                  }}
                >
                  显示更多候选
                </button>
              )}
            </>
          )}
        </section>
        <article
          id="result"
          aria-label="查询结果"
          tabIndex={-1}
          aria-live="polite"
        >
          {error ? (
            <>
              <p role="alert">
                本地数据不可用 · {problem}。可在页底“数据包”导入本地文件。
              </p>
              <button disabled={!!phase} onClick={() => manage("install")}>
                联网重试
              </button>
              <button disabled={!!phase} onClick={() => manage("verify")}>
                检查本地副本
              </button>
            </>
          ) : !ready ? (
            <p>
              {phase} · {Math.min(100, Math.floor((loaded / meta.size) * 100))}%
              <br />
              <progress value={loaded} max={meta.size} />{" "}
              {(loaded / 1e6).toFixed(1)} / {(meta.size / 1e6).toFixed(1)} MB{" "}
              <button onClick={() => manage("cancel")}>取消</button>
            </p>
          ) : !b || !hit ? (
            <>
              {!hits.length && rankHint(raw, input) && (
                <p>
                  当前名录包只收录种级记录，已保留原文。请核对原始名录，不自动归入某个种。
                </p>
              )}
              {input.includes("en") && key(raw) === "house wren" && <House />}
              <h2>
                {!raw.trim()
                  ? "试查一个鸟名"
                  : hits.length
                    ? "等待选择"
                    : rankHint(raw, input) || "当前名称包暂无匹配"}
              </h2>
              <p>
                {ioc ? (
                  "IOC 15.2 · 日文 10,704 种，中文 11,208 种，未标地区。"
                ) : (
                  <>
                    英文和学名各 11,172 种。中日补名仅红尾水鸲（IOC）。
                    <button
                      onClick={() => {
                        reset();
                        save({ ioc: true });
                      }}
                    >
                      切换到 IOC 查中日名
                    </button>
                  </>
                )}
                {input.length < 4 && (
                  <>
                    仅搜索了{input.map((l) => labels[l]).join("、")}。
                    <button
                      onClick={() => {
                        reset();
                        save({ input: [...langs] });
                      }}
                    >
                      不限语言重新搜索
                    </button>
                  </>
                )}
              </p>
              <div className={styles.flex}>
                {[
                  "红尾水鸲",
                  ioc ? "ルリビタキ" : "かわびたき",
                  "Common Kingfisher",
                ].map((s) => (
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
              <div className={styles.match}>
                {!special && (
                  <button disabled={!personal.item} onClick={personal.toggle}>
                    {personal.saved ? "已收藏 · 取消" : "收藏此鸟"}
                  </button>
                )}
                {picked && <button onClick={back}>返回候选</button>}
                <small>
                  种 · {b.family} ·{" "}
                  {hit.via === "old" ? "English" : labels[hit.via]} ·
                  {hit.via === "old"
                    ? "英文旧名命中 · Avibase 记录 eBird 2024–2026 亦使用此名"
                    : hit.exact
                      ? "精确命中"
                      : "已选候选"}
                </small>
              </div>
              {relation && <Scope edge={relation} cross={cross} source={b} />}
              {resolved?.primary && (
                <>
                  {out.map((l) => (
                    <div key={l} className={styles.row}>
                      <div>
                        <small>
                          {labels[l]}
                          {!strict &&
                            !b.ioc &&
                            b.id === 27919 &&
                            !cross &&
                            (l === "zh" || l === "ja") &&
                            (l === "ja" || !region) &&
                            " · IOC 等范围补名"}
                          {resolved?.origins[l]?.ioc && !resolved?.primary?.ioc
                            ? " · IOC 15.2 等范围补名"
                            : ""}
                          {l === "zh" && resolved?.origins[l]?.ioc
                            ? " · 未分地区" +
                              ((resolved?.origins[l]?.zhNames?.length ?? 0) > 1
                                ? " · 原表并列"
                                : "")
                            : ""}
                        </small>
                        <h2 lang={l} data-missing={!names[l] || undefined}>
                          {names[l] ??
                            (l === "zh" && region
                              ? region + " · 暂无地区来源"
                              : strict
                                ? "原表缺名"
                                : "尚无该语言名称")}
                        </h2>
                      </div>
                      {names[l] && (
                        <>
                          <button
                            aria-label={"复制" + labels[l]}
                            onClick={() => copy(names[l]!)}
                          >
                            复制
                          </button>
                          <button
                            aria-label={
                              l === "la" ? "放大 学名" : "放大" + labels[l]
                            }
                            onClick={(e) => {
                              opener.current = e.currentTarget;
                              setZoom(l);
                            }}
                          >
                            放大
                          </button>
                          <Evidence l={l} bird={resolved.origins[l]!} />
                        </>
                      )}
                    </div>
                  ))}
                  <details>
                    <summary>跨名录核对</summary>
                    {relation?.from} ·{" "}
                    {relation?.scope === "unknown" ? (
                      "暂无已核范围关系，不能据同名推定等价。"
                    ) : relation?.equivalent ? (
                      <a href={relation.url}>
                        {relation.evidence} · 已核等范围
                      </a>
                    ) : (
                      "范围有变化，见卡片上方。"
                    )}
                    切换名录会用原输入独立查找。
                  </details>
                  <button
                    disabled={!shown.length}
                    aria-pressed="true"
                    onClick={() =>
                      copy(shown.map((l) => names[l]).join(tab ? "\t" : "\n"))
                    }
                  >
                    复制整组{shown.length < out.length ? "（跳过缺名）" : ""}
                  </button>{" "}
                  <span role="status">{notice}</span>
                  {manual && (
                    <textarea
                      readOnly
                      aria-label="手动复制名称"
                      value={manual}
                      onFocus={(e) => e.target.select()}
                    />
                  )}
                </>
              )}
            </>
          )}
        </article>
      </main>
      <footer>
        <details>
          <summary>
            {ready && offline && !error ? "✓ 离线就绪" : "离线未就绪"} · 数据包
            · {pack?.version ?? "尚未验证"}
          </summary>
          <p>
            持久化存储 · {persist} · 主屏幕入口请另行自检，断网关闭后重开试查。
          </p>
          <div className={styles.pack}>
            <p>
              应用 0.12 · <span data-shell={shell}>应用缓存{shell}</span> ·{" "}
              {ready ? "本地查询通过" : "查询待验证"}
            </p>
            {!offline && <button onClick={retry}>重试应用自检</button>}
            <p>
              AviList v2026 · 英文和学名 11,172 种，IOC 中日补名 1 种<br />
              IOC 15.2 · 英文和学名 11,250 种，中文 11,208 种，日文 10,704 种
            </p>
            {state.active && ready && (
              <p>
                当前 {state.active.version} ·{" "}
                {state.active.installed
                  ? new Date(state.active.installed).toLocaleString()
                  : "从 0.4 保留"}{" "}
                · 摘要 {state.active.sha.slice(0, 12)}
              </p>
            )}
            <p>
              内置下载 {meta.version} · {meta.chunks.length} 块 ·{" "}
              {(meta.size / 1e6).toFixed(2)} MB。索引重排，鸟名与 dual-1 相同。
            </p>
            {phase && ready && (
              <p role="status">
                {phase} ·{" "}
                {Math.min(100, Math.floor((loaded / meta.size) * 100))}%{" "}
                <progress value={loaded} max={meta.size} />
                {loaded < meta.size && (
                  <button onClick={() => manage("cancel")}>取消</button>
                )}
              </p>
            )}
            {status && <p role="status">{status}</p>}
            {problem && ready && <p role="alert">{problem} · 当前包仍可查询</p>}
            <div className={styles.flex}>
              <button
                disabled={!!phase}
                onClick={() => {
                  check();
                  manage("verify");
                }}
              >
                完整校验
              </button>
              <button disabled={!!phase} onClick={() => manage("install")}>
                {state.active?.version === meta.version
                  ? "重新下载"
                  : state.active?.version === "dual-3"
                    ? "恢复内置 dual-2"
                    : "安装更新"}{" "}
                · {(meta.size / 1e6).toFixed(2)} MB
              </button>
              {state.previous && (
                <button disabled={!!phase} onClick={() => manage("rollback")}>
                  回退到 {state.previous.version} · 上一副本
                </button>
              )}
              <button onClick={() => location.reload()}>重新加载并自检</button>
            </div>
            <Updates
              worker={worker}
              active={pack}
              busy={!!phase}
              favorites={personal.lib.favorites}
            />
          </div>
          <p>
            IOU (2026) ·{" "}
            <a href="https://doi.org/10.48580/d4g8">
              IOC World Bird List 15.2 via GBIF
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>{" "}
            · 提取种级名称并索引，中文并列项用 ／ 分隔。
            <br />
            AviList Core Team. 2026.{" "}
            <a href="https://www.avilist.org/checklist/v2026/">
              AviList: The Global Avian Checklist, v2026
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>{" "}
            · © 2026 AviList Core Team。提取全部种级行，转换为 JSON
            并建立检索索引。AviList 页红尾水鸲的中日补名来自 IOC 15.2。Plumbeous
            Redstart 仅作检索别名，
            <a href="https://avibase.bsc-eoc.org/species.jsp?avibaseid=1850B440B1436E49">
              历史记录
            </a>
            。
          </p>
        </details>
      </footer>
      <dialog
        ref={dialog}
        aria-label="大字交流"
        onClose={() => {
          setZoom(undefined);
          opener.current?.focus({ preventScroll: true });
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") move(1);
          if (e.key === "ArrowLeft") move(-1);
        }}
      >
        {zoom && resolved?.primary && names[zoom] && (
          <>
            <button onClick={() => dialog.current?.close()}>关闭</button>
            <h1
              aria-live="polite"
              lang={zoom}
              onClick={() => dialog.current?.close()}
            >
              {names[zoom]}
            </h1>
            {zoom !== "la" && <i lang="la">{resolved.primary.la}</i>}
            {shown.length > 1 && (
              <p>
                <button onClick={() => move(-1)}>← 上一个</button>{" "}
                <button onClick={() => move(1)}>下一个 →</button>
              </p>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
