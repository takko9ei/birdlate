import ledger from "../../packages/core/reviewed.json";
import { rankHint } from "../../packages/core/batch";
import { useShell } from "./shell";
import { Updates } from "./updates";
import { Batch, type BatchControls } from "./batch";
import { Notebook, usePersonal } from "./personal";
import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { usePrefs, save, restore, Combinations } from "./preferences";
import { Scope, Range, Historical, Citation } from "./evidence";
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
function useExamples(
  gen: string | undefined,
  ioc: boolean,
  input: Lang[],
  sparse: boolean,
  targetIOC: boolean,
) {
  const key = JSON.stringify([gen, ioc, input, sparse, targetIOC]);
  type Sample = { lang: Lang; text: string };
  const [sample, set] = useState<{ key: string; rows: Sample[] }>();
  useEffect(() => {
    if (!gen) return;
    let seed = crypto.getRandomValues(new Uint32Array(1))[0];
    try {
      const k = "BirdLate:examples:" + key;
      const saved = sessionStorage.getItem(k);
      if (saved !== null) seed = Number(saved);
      else sessionStorage.setItem(k, String(seed));
    } catch {
      /* Session storage is optional. */
    }
    function receive({ data }: MessageEvent) {
      if (data.examples === key) set({ key, rows: data.rows });
    }
    worker.addEventListener("message", receive);
    worker.postMessage({ examples: key, seed, input, ioc, targetIOC, gen });
    return () => worker.removeEventListener("message", receive);
  }, [key]);
  return sample?.key === key ? sample.rows : [];
}
function PendingSearch() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    // Announce a slow lookup, never delay the lookup itself.
    const timer = window.setTimeout(() => setSlow(true), 180);
    return () => clearTimeout(timer);
  }, []);
  return slow ? <small role="status">正在本机查询…</small> : null;
}

function App() {
  const [sparse, setSparse] = useState(false),
    [layerError, setLayerError] = useState(false),
    [layerStatus, report] = useState(""),
    [layerFailed, setLayerFailed] = useState(false),
    [busy, busyLayer] = useState(false);
  const [file, choose] = useState<File>(),
    [rights, consent] = useState(false),
    [remove, confirmRemove] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const sheetOpener = useRef<HTMLButtonElement>(null);
  const batch = useRef<BatchControls>(null);
  const [rollbackTo, selectRollback] = useState<string>();
  const rollbackButton = useRef<HTMLButtonElement>(null);
  const cancelRollback = useRef<HTMLButtonElement>(null);
  const removeButton = useRef<HTMLButtonElement>(null);
  const cancelRemoval = useRef<HTMLButtonElement>(null);
  const nameFile = useRef<HTMLInputElement>(null);
  const recoveryActions = useRef<HTMLHeadingElement>(null);
  const nameActions = useRef<HTMLHeadingElement>(null);
  const inputStatus = useRef<HTMLParagraphElement>(null);
  const [page, setPage] = useState("设置");
  const [hint, dismiss] = useState(true);
  const [keyboard, reduce] = useState(false);
  useEffect(() => {
    const v = window.visualViewport;
    function adjust() {
      const focused = document.activeElement === field.current;
      reduce(
        focused && (innerHeight < 580 || (!!v && v.height < innerHeight - 100)),
      );
      document.documentElement.style.setProperty(
        "--kb",
        focused && v
          ? Math.max(0, innerHeight - v.height - v.offsetTop) + "px"
          : "0px",
      );
    }
    const frame = () => requestAnimationFrame(adjust);
    for (const t of ["resize", "focusin", "focusout"])
      window.addEventListener(t, frame);
    v?.addEventListener("resize", frame);
    v?.addEventListener("scroll", frame);
    return () => {
      for (const t of ["resize", "focusin", "focusout"])
        window.removeEventListener(t, frame);
      v?.removeEventListener("resize", frame);
      v?.removeEventListener("scroll", frame);
    };
  }, []);
  const groups = [
    "输入与搜索范围",
    "显示语言与顺序",
    "分类体系与名录",
    "来源、地区与匹配",
    "复制与导出",
    "数据与离线",
  ];
  const offlinePage = groups[5];
  const diagnostics = "版本、覆盖与诊断";
  const recoveryPage = "恢复与回退";
  const localNames = "本机中日名称";
  const dataSubpage = [diagnostics, recoveryPage, localNames].includes(page);
  const backPage = dataSubpage
    ? offlinePage
    : groups.includes(page)
      ? "设置"
      : undefined;

  function clearNameFile() {
    choose(undefined);
    consent(false);
  }

  function clearConfirmations() {
    selectRollback(undefined);
    confirmRemove(false);
    clearNameFile();
  }

  function openPage(
    title: string,
    { focusRow, from }: { focusRow?: string; from?: HTMLButtonElement } = {},
  ) {
    if (from) sheetOpener.current = from;
    clearConfirmations();
    setPage(title);
    requestAnimationFrame(() => {
      const d = sheet.current;
      if (!d) return;
      if (!d.open) d.showModal();
      d.scrollTop = 0;
      const row = focusRow
        ? Array.from(
            d.querySelectorAll<HTMLButtonElement>(
              "[data-settings-destination]",
            ),
          ).find(
            (el) =>
              el.dataset.settingsDestination === focusRow &&
              el.getClientRects().length,
          )
        : undefined;
      (row ?? d.querySelector("h2"))?.focus();
    });
  }

  function focusControl(ref: { current: HTMLElement | null }) {
    requestAnimationFrame(() => {
      if (sheet.current?.open && ref.current?.getClientRects().length)
        ref.current.focus();
    });
  }

  function installNames(file?: File) {
    busyLayer(true);
    setLayerFailed(false);
    report(file ? "正在本机校验与提取…" : "正在移除…");
    focusControl(nameActions);
    worker.postMessage({ layer: true, file });
  }
  const {
    options: { out, input, strict, tab, ioc },
    temporary,
  } = usePrefs();
  const [target, aim] = useState("same"),
    [region, area] = useState(""),
    [fallback, allow] = useState(true);
  const targetIOC = target === "same" ? ioc : target === "ioc";
  const special = targetIOC !== ioc || !!region || !fallback;
  const [state, setState] = useState<Slots>({}),
    [phase, setPhase] = useState("正在准备"),
    [status, setStatus] = useState(""),
    [problem, setProblem] = useState("");
  function manage(action: string, destination?: string) {
    worker.postMessage({ action, destination });
  }
  const [raw, setRaw] = useState(""),
    [composing, setComposing] = useState(false),
    [next, setNext] = useState<number>(),
    [loaded, setLoaded] = useState(0),
    // Only a completed search may return an empty array.
    [reply, setReply] = useState<Hits>(),
    [revision, refresh] = useState(0),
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
    zoomClose = useRef<HTMLButtonElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  function reset() {
    seq.current++;
    setNext(undefined);
    setReply(undefined);
    refresh((n) => n + 1);
    pick(undefined);
    msg("");
    setManual("");
  }
  function change(s: string) {
    if (raw === s) return;
    reset();
    setRaw(s);
    if (window.scrollY > 0) window.scrollTo(0, 0);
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
      if (d.layerStatus) {
        busyLayer(false);
        report(d.layerStatus);
        setLayerFailed(!!d.layerFailed);
        choose(undefined);
        consent(false);
        confirmRemove(false);
        return;
      }
      if (d.batch || d.examples) return;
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
        setSparse(d.sparse);
        setLayerError(d.layerError);
        setReady(true);
        check();
      } else {
        setReply((prev) => (d.cursor && prev ? [...prev, ...d.hits] : d.hits));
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
  }, [raw, input, ready, composing, ioc, state, revision]);
  const hits = reply ?? [];
  const pending = ready && !!raw.trim() && reply === undefined;
  const hit = hits.find((h) => h.b.id === picked) ?? unique(hits),
    b = hit ? official(hit.b, strict) : undefined;
  const cross = hit ? !!hit.b.ioc !== targetIOC : targetIOC !== ioc;
  const resolved = hit
    ? output(hit.b, cross, strict, region, fallback)
    : undefined;
  const pack = ready ? state.active : undefined;
  const samples = useExamples(pack?.id, ioc, input, sparse, targetIOC);
  const snapshot = pack && { ...pack, sparse };
  const personal = usePersonal(
    hit && resolved?.primary && !composing && !special
      ? { ...hit, b: { ...resolved.primary, ...resolved.text } }
      : undefined,
    raw,
    picked !== undefined,
    snapshot,
  );
  useEffect(() => {
    msg("");
    setManual("");
  }, [strict, out, tab, target, region, fallback]);

  const relation = resolved?.edge;
  // Only positive matches may lead with names. Keep scope warnings above them.
  const namesFirst =
    !!resolved?.primary &&
    !picked &&
    !special &&
    !strict &&
    (!cross || relation?.equivalent) &&
    (!relation?.targets.length || relation.equivalent);
  const names = resolved?.text ?? {};
  const shown = out.filter((l) => names[l]);
  useEffect(() => {
    const d = dialog.current;
    if (zoom && names[zoom] && resolved?.primary) {
      if (d && !d.open) {
        d.showModal();
        zoomClose.current?.focus();
      }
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
  useEffect(() => {
    if (!notice || manual) return;
    const timer = window.setTimeout(() => msg(""), 2600);
    return () => clearTimeout(timer);
  }, [notice, manual]);
  async function copy(text: string) {
    setManual("");
    try {
      await navigator.clipboard.writeText(text);
      dismiss(false);
      msg("已复制 · " + (text.length > 20 ? text.slice(0, 18) + "…" : text));
    } catch {
      msg("请手动复制");
      setManual(text);
    }
  }
  function move(n: number) {
    if (zoom)
      setZoom(shown[(shown.indexOf(zoom) + n + shown.length) % shown.length]);
  }
  const matchInfo = hit && b && (
    <>
      <div className={styles.match}>
        {picked && (
          <button className={styles.back} onClick={back}>
            返回候选
          </button>
        )}
        <small>
          种 · {b.family} · {hit.b.ioc ? "GBIF IOC" : "AviList v2026"} ·{" "}
          {labels[hit.via]} · {hit.exact ? "精确命中" : "已选候选"}
        </small>
      </div>
      {relation && (
        <Scope
          direct={!!resolved?.primary && !cross}
          strict={strict}
          edge={relation}
          cross={cross}
          source={b}
        />
      )}
    </>
  );
  return (
    <div
      className={styles.app + " " + styles.field}
      onKeyDown={(e) => {
        if (
          e.key !== "Escape" ||
          e.defaultPrevented ||
          e.nativeEvent.isComposing ||
          ime.current
        )
          return;
        const el = e.target as HTMLElement;
        if (el.matches("select")) return;
        const detail = el.closest<HTMLDetailsElement>("details[open]");
        if (detail) {
          e.preventDefault();
          detail.open = false;
          detail.querySelector<HTMLElement>(":scope > summary")?.focus();
        } else if (picked && !document.querySelector("dialog[open]")) {
          e.preventDefault();
          back();
        }
      }}
    >
      <header>
        <strong>
          <span className={styles.mark} aria-hidden="true" />
          BirdLate
        </strong>
        <button onClick={(e) => openPage(groups[2], { from: e.currentTarget })}>
          {ioc ? "IOC 15.1" : "AviList v2026"}
        </button>
      </header>
      {updated && (
        <p role="status">
          新版应用已缓存，请完成当前操作后刷新。
          <button onClick={() => location.reload()}>刷新应用</button>
        </p>
      )}
      {pack && ![meta.version, "dual-7"].includes(pack.version) && (
        <button disabled={!!phase} onClick={() => manage("install")}>
          启用等范围中日补名 · 更新数据 {(meta.size / 1e6).toFixed(2)}{" "}
          MB（仅非商业）
        </button>
      )}
      <div className={styles.dock} data-short={keyboard || undefined}>
        <div className={styles.search}>
          <label className={styles.entry} htmlFor="bird-search">
            {!raw && !composing && samples[0] && (
              <span className={styles.hint}>
                查鸟名<span>例如</span>
              </span>
            )}
            <input
              ref={field}
              id="bird-search"
              type="search"
              enterKeyHint="done"
              aria-label="搜索鸟名"
              placeholder={samples[0]?.text ?? "输入鸟名或学名"}
              maxLength={180}
              defaultValue=""
              onCompositionStart={() => {
                ime.current = true;
                reset();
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
                if (
                  e.key === "Enter" &&
                  keyboard &&
                  e.nativeEvent.keyCode !== 229
                )
                  e.currentTarget.blur();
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
          </label>
          <button
            hidden={!raw && !composing}
            onClick={() => {
              field.current!.value = "";
              change("");
              field.current!.focus();
            }}
          >
            清空
          </button>
        </div>
        <nav>
          <Notebook
            personal={personal}
            pack={snapshot}
            clear={(value = "") => {
              aim("same");
              area("");
              allow(true);
              field.current!.value = value;
              reset();
              setRaw(value);
              if (value) field.current!.focus();
            }}
          />
          <button
            onClick={(e) => openPage("批量查名", { from: e.currentTarget })}
          >
            批量
          </button>
          <button onClick={(e) => openPage("设置", { from: e.currentTarget })}>
            设置
          </button>
        </nav>
      </div>
      {ready &&
        (layerError ||
          (!phase &&
            (!!problem ||
              !["等待接管", "正在核对", "已核对"].includes(shell)))) && (
          <button
            onClick={(e) =>
              openPage(layerError ? localNames : recoveryPage, {
                from: e.currentTarget,
              })
            }
          >
            {layerError ? "本机名称无法读取" : "离线检查未通过"} · 检查数据
          </button>
        )}
      <main>
        <section>
          <h1>鸟名互译</h1>
          {temporary && <p>偏好仅本次有效，无法读写设置。</p>}
          {input.length < 4 && (
            <div className={styles.flex}>
              <button
                className={styles.quietAction}
                onClick={(e) => openPage(groups[0], { from: e.currentTarget })}
              >
                仅搜索了{input.map((l) => labels[l]).join("、")}
              </button>
              <button
                className={styles.quietAction}
                onClick={() => {
                  reset();
                  save({ input: [...langs] });
                }}
              >
                不限语言重新搜索
              </button>
            </div>
          )}
          {pending && !composing && <PendingSearch key={raw} />}
          {special && (
            <p>
              单条核对 · {ioc ? "GBIF IOC" : "AviList v2026"} →{" "}
              {targetIOC ? "GBIF IOC" : "AviList v2026"} {region} ·
              暂不写入收藏与历史{" "}
              <button
                className={styles.quietAction}
                onClick={() => {
                  aim("same");
                  area("");
                  allow(true);
                }}
              >
                返回普通查询
              </button>
            </p>
          )}
          {strict && (
            <p>
              {targetIOC
                ? "严格模式 · IOC 原表"
                : "严格模式 · IOC 补名仅供搜索"}
            </p>
          )}
          {!b && hits.length > 0 && (
            <>
              <h3>
                请选择候选 · {hits.length}
                {next ? "＋" : ""}
              </h3>
              {hits.map(({ b, via, suggestion }) => (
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
                  <span>
                    {suggestion ? "漏词建议 · " : ""}
                    <bdi lang={via}>{b[via]}</bdi>
                  </span>
                  <small>
                    种 · <i lang="la">{b.la}</i> · {b.family} ·{" "}
                    {b.ioc ? "GBIF IOC" : "AviList v2026"}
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
                      foreignPage: hits[0]?.foreign,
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
          aria-busy={pending}
          aria-label="查询结果"
          tabIndex={-1}
          aria-live="polite"
        >
          {error ? (
            <>
              <p role="alert">
                本地数据不可用 · {problem}。
                <button
                  onClick={(e) =>
                    openPage(groups[5], { from: e.currentTarget })
                  }
                >
                  数据与离线
                </button>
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
              <button
                disabled={phase === "正在准备"}
                onClick={() => manage("cancel")}
              >
                取消
              </button>
            </p>
          ) : pending || composing ? null : !b || !hit ? (
            <>
              {!hits.length && rankHint(raw, input) && (
                <p>
                  当前名录包只收录种级记录，已保留原文。请核对原始名录，不自动归入某个种。
                </p>
              )}
              {input.includes("en") && <Historical query={key(raw)} />}
              {!hits.length && (raw.trim() || samples.length > 1) && (
                <h2>
                  {!raw.trim()
                    ? "试查一个鸟名"
                    : rankHint(raw, input) || "当前名称包暂无匹配"}
                </h2>
              )}
              {!raw.trim() && (
                <div className={styles.samples}>
                  {samples.slice(1).map(({ lang, text }) => (
                    <button
                      lang={lang}
                      key={text}
                      onClick={() => {
                        field.current!.value = text;
                        change(text);
                      }}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              {!namesFirst && matchInfo}
              {resolved?.primary && (
                <>
                  {out.map((l) => (
                    <div key={l} className={styles.term}>
                      <small>{labels[l]}</small>
                      <h2 lang={l} data-missing={!names[l] || undefined}>
                        {names[l] ? (
                          <button
                            onClick={() => {
                              if (window.getSelection()?.isCollapsed !== false)
                                void copy(names[l]!);
                            }}
                          >
                            {names[l]!.split(" ／ ").map((part, index) => (
                              <span key={index}>
                                {index > 0 && " ／ "}
                                <bdi>{part}</bdi>
                              </span>
                            ))}
                          </button>
                        ) : l === "zh" && region ? (
                          region + " · 暂无地区来源"
                        ) : strict ? (
                          "原表缺名"
                        ) : (
                          "尚无该语言名称"
                        )}
                      </h2>
                      {names[l] && (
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
                      )}
                    </div>
                  ))}
                  <div
                    className={styles.resultActions}
                    role="group"
                    aria-label="名称操作"
                  >
                    {hint && shown.length > 0 && !notice && (
                      <small className={styles.copyHint}>点击名称复制</small>
                    )}
                    <button
                      disabled={!shown.length}
                      className={styles.copyGroup}
                      onClick={() =>
                        copy(shown.map((l) => names[l]).join(tab ? "\t" : "\n"))
                      }
                    >
                      复制整组{shown.length < out.length ? "（跳过缺名）" : ""}
                    </button>
                    {!special && resolved?.primary && (
                      <button
                        className={styles.save}
                        disabled={!personal.item}
                        aria-pressed={personal.saved}
                        onClick={personal.toggle}
                      >
                        收藏此鸟
                      </button>
                    )}
                    <span
                      role="status"
                      className={manual ? undefined : styles.copied}
                    >
                      {notice}
                    </span>
                  </div>
                  {manual && (
                    <textarea
                      readOnly
                      aria-label="手动复制名称"
                      autoFocus
                      value={manual}
                      onFocus={(e) => e.target.select()}
                    />
                  )}
                  <details className={styles.sources} key={b.id}>
                    <summary>来源信息</summary>
                    {namesFirst && matchInfo}
                    {shown.map((l) => (
                      <p key={l}>
                        {labels[l]} · <bdi lang={l}>{names[l]}</bdi>
                        <br />
                        {resolved.origins[l]?.ioc &&
                          !resolved.primary?.ioc &&
                          "IOC 等范围补名 · "}
                        {l === "zh" &&
                          resolved.origins[l]?.ioc &&
                          "未分地区 · "}
                        <Citation bird={resolved.origins[l]!} l={l} />
                      </p>
                    ))}
                    {relation?.from} ·{" "}
                    {relation?.scope === "unknown" ? (
                      "暂无已核范围关系，不能据同名推定等价。"
                    ) : relation?.equivalent ? (
                      <a href={relation.url}>
                        {relation.evidence} · 已核等范围
                      </a>
                    ) : (
                      "范围有变化，见上方说明。"
                    )}
                    切换名录会用原输入独立查找。
                  </details>
                </>
              )}
            </>
          )}
        </article>
      </main>
      <dialog
        ref={sheet}
        className={styles.sheet}
        aria-labelledby="panelName"
        onCancel={(e) => {
          if (page === "批量查名" && batch.current?.cancelCorrection())
            e.preventDefault();
        }}
        onClose={() => {
          clearConfirmations();
          if (page === "批量查名") batch.current?.cancelCorrection(false);
          const from = sheetOpener.current;
          (from?.isConnected ? from : field.current)?.focus({
            preventScroll: true,
          });
        }}
      >
        <div className={styles.sheetHead}>
          {backPage && (
            <button
              aria-label={"返回" + backPage}
              onClick={() => openPage(backPage, { focusRow: page })}
            >
              返回
            </button>
          )}
          <h2 tabIndex={-1} id="panelName">
            {page}
          </h2>
          <button onClick={() => sheet.current?.close()}>关闭</button>
        </div>
        {page === "设置" && (
          <div className={styles.settingsIndex}>
            {[
              {
                title: "查找与核对",
                destinations: [groups[0], groups[2], groups[3]],
              },
              { title: "显示与分享", destinations: [groups[1], groups[4]] },
              { title: "本机使用", destinations: [offlinePage] },
            ].map(({ title, destinations }) => (
              <section key={title}>
                <h3>{title}</h3>
                {destinations.map((t) => (
                  <button
                    type="button"
                    className={styles.category}
                    aria-label={t}
                    data-settings-destination={t}
                    key={t}
                    onClick={() => openPage(t)}
                  >
                    {t}
                  </button>
                ))}
              </section>
            ))}
          </div>
        )}
        {page === groups[0] && (
          <div className={styles.settingRows}>
            <p ref={inputStatus} tabIndex={-1}>
              {input.length === 4 ? "所有语言" : "仅搜索勾选语言"}
            </p>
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
            {input.length < langs.length && (
              <button
                className={styles.quietAction}
                onClick={() => {
                  reset();
                  save({ input: [...langs] });
                  focusControl(inputStatus);
                }}
              >
                搜索所有语言
              </button>
            )}
          </div>
        )}
        {page === groups[1] && <Combinations />}
        {page === groups[2] && (
          <div className={styles.settingRows}>
            <label>
              查询名录
              <select
                aria-label="查询名录"
                value={ioc ? "ioc" : "av"}
                onChange={(e) => {
                  reset();
                  save({ ioc: e.target.value === "ioc" });
                }}
              >
                <option value="av">AviList v2026</option>
                <option value="ioc">IOC 15.1 · GBIF</option>
              </select>
            </label>
            <label>
              目标名录
              <select
                aria-label="目标名录"
                value={target}
                onChange={(e) => aim(e.target.value)}
              >
                <option value="same">跟随输入</option>
                <option value="av">AviList v2026</option>
                <option value="ioc">GBIF IOC</option>
              </select>
            </label>
          </div>
        )}
        {page === groups[3] && (
          <div className={styles.settingRows}>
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
                checked={fallback && !strict}
                disabled={strict}
                onChange={(e) => allow(e.target.checked)}
              />
              允许 IOC 等范围补缺（仅日常）
            </label>
            <label>
              <input
                type="checkbox"
                checked={strict}
                onChange={() => save({ strict: !strict })}
              />
              严格模式 · 只输出当前名录有据名称
            </label>
          </div>
        )}
        {page === groups[4] && (
          <div className={styles.settingRows}>
            <label>
              <input
                type="checkbox"
                checked={tab}
                onChange={() => save({ tab: !tab })}
              />
              整组用制表符分隔
            </label>
            <p className={styles.settingNote}>
              批量结果始终使用制表符，保留原行序。
            </p>
          </div>
        )}
        {groups.slice(0, 4).includes(page) && (
          <small className={styles.formHint}>
            更改查询条件会清除批量结果，保留鸟单原文。
          </small>
        )}
        <div
          className={styles.offlineSettings}
          hidden={page !== offlinePage && page !== recoveryPage}
        >
          <div className={styles.offlineSummary} hidden={page !== offlinePage}>
            <p data-offline-status role="status">
              {ready && offline && !error ? "✓ 离线就绪" : "离线未就绪"}
            </p>
            {ready &&
              offline &&
              !error &&
              persist !== "检查中" &&
              persist !== "已获准" && (
                <small>浏览器可能回收离线数据。出门前可断网重开试查。</small>
              )}
          </div>
          {phase && (
            <div className={styles.packProgress}>
              <p role="status">
                {phase}
                {phase === "正在下载" &&
                  ` · ${Math.min(100, Math.floor((loaded / meta.size) * 100))}%`}
              </p>
              {phase === "正在下载" && (
                <progress
                  aria-label="下载进度"
                  value={loaded}
                  max={meta.size}
                />
              )}
              {loaded < meta.size && (
                <button
                  disabled={phase === "正在准备"}
                  onClick={() => manage("cancel")}
                >
                  取消
                </button>
              )}
            </div>
          )}
          {status && <p role="status">{status}</p>}
          {problem && (
            <p role={problem === "已取消" && ready ? "status" : "alert"}>
              {problem} · {ready ? "当前包仍可查询" : "当前包无法查询"}
            </p>
          )}
          {!offline && <button onClick={retry}>重试应用自检</button>}
          <div hidden={page !== offlinePage}>
            <Updates
              worker={worker}
              active={pack}
              busy={!!phase}
              favorites={personal.lib.favorites}
            />
            {layerError && (
              <p role="alert">
                本机名称无法读取。可在本机中日名称中替换或移除。
              </p>
            )}
            <div className={styles.dataRoutes}>
              {[recoveryPage, localNames, diagnostics].map((t) => {
                const name =
                  t === localNames
                    ? `${t} · ${layerError ? "读取失败" : sparse ? "已安装" : "未安装"}`
                    : t;
                return (
                  <button
                    type="button"
                    key={t}
                    className={styles.category}
                    data-settings-destination={t}
                    aria-label={name}
                    onClick={() => openPage(t)}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
          <div hidden={page !== recoveryPage}>
            <section className={styles.dataSection}>
              <h3 tabIndex={-1} ref={recoveryActions}>
                检查本机数据
              </h3>
              <p>完整校验会检查当前包。发现损坏时会尝试恢复可用副本。</p>
              <div className={styles.offlineActions}>
                <button
                  disabled={!!phase}
                  onClick={() => {
                    check();
                    manage("verify");
                  }}
                >
                  完整校验
                </button>
                <button onClick={() => location.reload()}>
                  重新加载并自检
                </button>
              </div>
            </section>
            <section className={styles.dataSection}>
              <h3>从网络恢复</h3>
              <p>下载内置版本。下载与校验完成后才切换，保留个人快照。</p>
              <button disabled={!!phase} onClick={() => manage("install")}>
                {state.active?.version === meta.version
                  ? "重新下载"
                  : state.active?.version === "dual-7"
                    ? "恢复内置 " + meta.version
                    : "安装更新"}{" "}
                · {(meta.size / 1e6).toFixed(2)} MB
              </button>
            </section>
            <section className={styles.dataSection}>
              <h3>使用上一副本</h3>
              {state.previous ? (
                rollbackTo === state.previous.id ? (
                  <>
                    <p>
                      将校验并切换到 {state.previous.version}
                      。个人快照会保留，依赖当前版本的记录可能需要复核。
                    </p>
                    <div className={styles.offlineActions}>
                      <button
                        data-primary
                        disabled={!!phase}
                        onClick={() => {
                          manage("rollback", rollbackTo);
                          selectRollback(undefined);
                          focusControl(recoveryActions);
                        }}
                      >
                        确认回退
                      </button>
                      <button
                        ref={cancelRollback}
                        onClick={() => {
                          selectRollback(undefined);
                          focusControl(rollbackButton);
                        }}
                      >
                        取消回退
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    ref={rollbackButton}
                    disabled={!!phase}
                    onClick={() => {
                      selectRollback(state.previous!.id);
                      focusControl(cancelRollback);
                    }}
                  >
                    回退到 {state.previous.version} · 上一副本
                  </button>
                )
              ) : (
                <p>目前没有可回退的副本。</p>
              )}
            </section>
          </div>
        </div>
        <div className={styles.offlineSettings} hidden={page !== localNames}>
          {layerError ? (
            <p role="alert">本机名称无法读取。请替换或移除损坏的名称表。</p>
          ) : (
            <p role="status">
              {sparse ? "已安装本机名称" : "尚未导入本机名称"}
            </p>
          )}
          {layerStatus && (
            <p role={layerFailed ? "alert" : "status"}>{layerStatus}</p>
          )}
          <section className={styles.dataSection}>
            <h3 ref={nameActions} tabIndex={-1}>
              {sparse || layerError ? "替换名称表" : "导入名称表"}
            </h3>
            <p>
              可选。eBird 2026-10-27 Sparse
              提供中文简体（未指定地区）和日文，仅用于 AviList
              补名。严格模式仅用于检索。文件留在本机。
            </p>
            {sparse && <p>本机覆盖 · 中文 11,143 种 · 日文 10,556 种。</p>}
            <label className={styles.fileAction}>
              选择 eBird 工作簿
              <input
                ref={nameFile}
                type="file"
                disabled={busy}
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => {
                  const selected = e.currentTarget.files?.[0];
                  e.currentTarget.value = "";
                  if (!selected) return;
                  choose(selected);
                  consent(false);
                  report("");
                  setLayerFailed(false);
                  confirmRemove(false);
                }}
              />
            </label>
            {!file && (
              <p className={styles.settingNote}>
                需要原版 XLSX（47.36 MB）。先下载{" "}
                <a
                  href="https://cornell.box.com/s/fjp112mh25nlvbyr1p28r9ya7nriblls"
                  rel="noreferrer"
                  target="_blank"
                >
                  Cornell 官方文件
                </a>{" "}
                并保存到本机；iPhone 可存入“文件”。
              </p>
            )}
            {file && (
              <div className={styles.namePreview}>
                <p>
                  <bdi>{file.name}</bdi> · {(file.size / 1e6).toFixed(2)} MB
                </p>
                {(sparse || layerError) && (
                  <p>校验通过后替换已有名称表。个人快照会保留。</p>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={rights}
                    onChange={(e) => consent(e.target.checked)}
                  />
                  我有权在本机使用此文件
                </label>
                <div className={styles.offlineActions}>
                  <button
                    data-primary
                    disabled={busy || !rights || !!phase || !ready}
                    onClick={() => installNames(file)}
                  >
                    {sparse || layerError ? "确认替换名称" : "确认导入名称"}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      clearNameFile();
                      focusControl(nameFile);
                    }}
                  >
                    取消选择
                  </button>
                </div>
              </div>
            )}
          </section>
          {(sparse || layerError) && (
            <section className={styles.dataSection}>
              <h3>移除已导入的名称</h3>
              {remove ? (
                <>
                  <p>
                    移除后继续使用内置名称。个人快照会保留，使用本机名称的记录需复核。
                  </p>
                  <div className={styles.offlineActions}>
                    <button
                      data-primary
                      disabled={busy || !!phase || !ready}
                      onClick={() => installNames()}
                    >
                      确认移除名称
                    </button>
                    <button
                      ref={cancelRemoval}
                      disabled={busy}
                      onClick={() => {
                        confirmRemove(false);
                        focusControl(removeButton);
                      }}
                    >
                      取消移除
                    </button>
                  </div>
                </>
              ) : (
                <button
                  ref={removeButton}
                  disabled={busy || !!phase || !ready}
                  onClick={() => {
                    clearNameFile();
                    confirmRemove(true);
                    focusControl(cancelRemoval);
                  }}
                >
                  移除本机名称
                </button>
              )}
            </section>
          )}
          <p className={styles.settingNote}>
            个人备份含已保存名称的快照，不含名称表。请勿公开分享。
          </p>
          {!ready && (
            <p className={styles.settingNote}>
              请先恢复离线数据，再导入或移除名称。
            </p>
          )}
        </div>
        <div
          className={styles.offlineDiagnostics}
          hidden={page !== diagnostics}
        >
          <section>
            <h3>本机状态与版本</h3>
            <p>{pack ? "当前数据包 · " + pack.version : "尚未验证数据包"}</p>
            <p>
              持久化存储 · {persist} ·
              主屏幕入口请另行自检，断网关闭后重开试查。
            </p>
            <p>
              应用 0.17 · <span data-shell={shell}>应用缓存{shell}</span> ·{" "}
              {ready ? "本地查询通过" : "查询待验证"}
            </p>
            {state.active && ready && (
              <p>
                安装时间 ·{" "}
                {state.active.installed
                  ? new Date(state.active.installed).toLocaleString()
                  : "从 0.4 保留"}{" "}
                · 摘要 {state.active.sha.slice(0, 12)}
              </p>
            )}
            <p>
              内置下载 {meta.version} · {meta.chunks.length} 块 ·{" "}
              {(meta.size / 1e6).toFixed(2)} MB。名称来源与分类分开检索。
            </p>
          </section>
          <section>
            <h3>名称覆盖与来源</h3>
            <p>
              AviList v2026 · 英文和学名 11,172 种，
              {[meta.version, "dual-7"].includes(
                state.active?.version ?? "",
              ) ? (
                <>
                  IOC 15.1 等范围 {meta.supplements.equal} 种，中文补名{" "}
                  {meta.supplements.zh} 种，日文补名 {meta.supplements.ja} 种
                </>
              ) : (
                <>
                  旧包 · 已核等范围{" "}
                  {ledger.groups.filter((g) => g.equal && g.complete).length} 种
                </>
              )}
              <br />
              IOC 15.1 · GBIF · 英文和学名 11,250 种，中文 11,208 种，日文
              10,704 种
            </p>
            <p>
              GBIF 归档标注 15.2，实际分类序列与 IOC 15.1 相符，和官方 15.2
              主表有差异。概念对照 © 2025 Denis Lepage ·{" "}
              <a href="https://avibase.bsc-eoc.org/avibase_data_bibliographic_2025_v1.jsp">
                Avibase 2025 v1
              </a>{" "}
              ·{" "}
              <a href="https://creativecommons.org/licenses/by-nc/4.0/">
                CC BY-NC 4.0
              </a>
              ，仅限非商业用途。
            </p>
            <p>
              IOU (2026) ·{" "}
              <a href="https://doi.org/10.48580/d4g8">
                IOC World Bird List 15.1 via GBIF
              </a>{" "}
              ·{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/">
                CC BY 4.0
              </a>{" "}
              · 提取种级名称并索引，中文并列项用 ／ 分隔。
              <br />
              AviList Core Team. 2026.{" "}
              <a href="https://www.avilist.org/checklist/v2026/">
                AviList: The Global Avian Checklist, v2026
              </a>{" "}
              ·{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/">
                CC BY 4.0
              </a>{" "}
              · © 2026 AviList Core Team。提取全部种级行，转换为 JSON
              并建立检索索引。跨表补名仅采用已核等范围的 IOC 原名。
            </p>
          </section>
        </div>
        <div hidden={page !== "批量查名"}>
          <Batch
            ref={batch}
            opts={{ targetIOC, region, fallback }}
            worker={worker}
            gen={pack?.id}
            sparse={sparse}
          />
        </div>
      </dialog>
      <dialog
        ref={dialog}
        aria-label="大字交流"
        onClose={() => {
          setZoom(undefined);
          opener.current?.focus({ preventScroll: true });
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            move(e.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        {zoom && resolved?.primary && names[zoom] && (
          <>
            <div className={styles.zoomHeader}>
              <button
                ref={zoomClose}
                className={styles.quietAction}
                onClick={() => dialog.current?.close()}
              >
                关闭
              </button>
            </div>
            <h1 aria-live="polite" lang={zoom}>
              <button
                className={styles.zoomName}
                aria-label={names[zoom] + "，关闭大字交流"}
                onClick={() => dialog.current?.close()}
              >
                {names[zoom]}
              </button>
            </h1>
            {zoom !== "la" && <i lang="la">{resolved.primary.la}</i>}
            {shown.length > 1 && (
              <p>
                <button className={styles.quietAction} onClick={() => move(-1)}>
                  ← 上一个
                </button>{" "}
                <button className={styles.quietAction} onClick={() => move(1)}>
                  下一个 →
                </button>
              </p>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
