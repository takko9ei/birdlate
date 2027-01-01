import { Scope, Range, Citation } from "./evidence";
import {
  useState,
  useRef,
  useEffect,
  useImperativeHandle,
  type Ref,
} from "react";
import { labels, type Hits } from "../../packages/core";
import { split, result, tsv, type Line } from "../../packages/core/batch";
import { usePrefs } from "./preferences";
import s from "./ui.module.css";
let sequence = 0;
export type BatchControls = {
  cancelCorrection: (returnToRow?: boolean) => boolean;
};
export function Batch({
  ref,
  worker,
  gen,
  sparse,
  opts,
}: {
  ref: Ref<BatchControls>;
  opts: { targetIOC: boolean; region: string; fallback: boolean };
  worker: Worker;
  gen?: string;
  sparse: boolean;
}) {
  const { out, input, ioc, strict } = usePrefs().options;
  const [text, write] = useState(""),
    [lines, set] = useState<Line[]>([]),
    [undo, history] = useState<Line[]>([]),
    [only, filter] = useState(false),
    [limit, more] = useState(40);
  const [progress, tick] = useState<number>(),
    [message, msg] = useState(""),
    [manual, fallback] = useState("");
  const [editId, edit] = useState<number>();
  const [draft, drafting] = useState(false);
  const [submitted, commit] = useState("");
  const [query, change] = useState("");
  const filterBtn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const scroll = useRef(0);
  const current = lines.find((l) => l.id === editId);
  function resume(id?: number) {
    edit(undefined);
    requestAnimationFrame(() => {
      const dialog = panel.current?.closest("dialog");
      if (!dialog?.open || !panel.current?.getClientRects().length) return;
      const button = panel.current?.querySelector<HTMLButtonElement>(
        '[data-fix="' + id + '"]',
      );
      dialog.scrollTop = id ? scroll.current : 0;
      (button ?? filterBtn.current)?.focus();
    });
  }
  const busy = progress !== undefined;
  const handler = useRef<(e: MessageEvent) => void>(() => {});
  function cancel() {
    worker.postMessage({ batch: ++sequence });
    handler.current = () => {};
    tick(undefined);
  }
  function cancelCorrection(returnToRow = true) {
    if (!current) return false;
    if (busy) cancel();
    if (returnToRow) resume(current.id);
    else edit(undefined);
    return true;
  }
  useImperativeHandle(ref, () => ({ cancelCorrection }));
  function clear() {
    cancel();
    edit(undefined);
    drafting(false);
    msg("");
    set([]);
    history([]);
    fallback("");
    more(40);
    filter(false);
  }
  const scope = JSON.stringify([gen, sparse, input, ioc, strict, out, opts]);
  useEffect(() => {
    clear();
    const receive = (e: MessageEvent) => handler.current(e);
    worker.addEventListener("message", receive);
    return () => worker.removeEventListener("message", receive);
  }, [scope]);
  function replace(line: Line, save = true) {
    const prev = lines[line.id - 1];
    if (save) history([...undo.slice(-99), prev]);
    set(lines.map((x) => (x.id === line.id ? line : x)));
    const gone = only && !result(line, out, strict, input, opts).issue;
    msg(
      gone
        ? "第 " + line.id + " 行已移出异常列表"
        : save
          ? "已更新第 " + line.id + " 行"
          : "已撤销第 " + line.id + " 行",
    );
    if (current || gone || !save) resume(line.id);
    fallback("");
  }
  function run(edit?: Line) {
    const next = edit ? [edit] : split(text);
    fallback("");
    if (next.length > 1000 || next.some((l) => l.query.length > 180)) {
      msg("每次最多 1000 行，每行最多 180 字符。请分段查询。");
      return;
    }

    tick(0);
    msg("");
    const batch = ++sequence;
    handler.current = ({ data: d }) => {
      if (d.batch !== batch) return;
      if (d.percent !== undefined) {
        tick(d.percent);
        return;
      }
      tick(undefined);
      if (d.failed) {
        msg("数据包已变化或读取失败，请检查后重试。");
        return;
      }
      if (edit) replace({ ...edit, hits: d.rows[0], pick: undefined });
      else {
        clear();
        commit(text);
        set(next.map((l, i) => ({ ...l, hits: d.rows[i] as Hits })));
        msg(next.length + " 行 · 本地检索 " + d.ms + " ms");
        resume();
      }
    };
    worker.postMessage({
      batch,
      lines: next.map((l) => l.query),
      input,
      ioc,
      gen,
    });
  }
  const issues = lines.filter((l) => result(l, out, strict, input, opts).issue);
  const visible = only ? issues : lines;
  const limited =
    strict ||
    opts.region ||
    input.length < 4 ||
    ioc !== opts.targetIOC ||
    !opts.fallback;
  const reviewing = !!lines.length && !draft;
  const options = (
    <small>
      {ioc ? "IOC 15.1" : "AviList v2026"}
      {ioc !== opts.targetIOC &&
        (opts.targetIOC ? " → IOC 15.1" : " → AviList v2026")}{" "}
      · {strict ? "严格" : opts.fallback ? "日常" : "不补名"} {opts.region} ·{" "}
      {input.length === 4
        ? "自动识别"
        : "仅搜索" + input.map((l) => labels[l]).join("、")}{" "}
      → {out.map((l) => labels[l]).join("、")}
    </small>
  );
  const feedback = (
    <div role="status" className={s.feedback}>
      {message}
    </div>
  );
  function startFix(line: Line) {
    const dialog = panel.current?.closest("dialog");
    scroll.current = dialog?.scrollTop ?? 0;
    if (dialog) dialog.scrollTop = 0;
    edit(line.id);
    change(line.query);
    msg("");
    fallback("");
  }
  return (
    <div ref={panel} className={s.batch}>
      {current ? (
        <form
          className={s.revise}
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            if (query === current.query) resume(current.id);
            else run({ ...current, query });
          }}
        >
          <small>第 {current.id} 行 · 保留原文</small>
          <h3>{current.raw || "空行"}</h3>
          <label>
            改查名称
            <input
              aria-label="改查名称"
              autoFocus
              onFocus={(e) => e.target.select()}
              readOnly={busy}
              maxLength={180}
              value={query}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <div className={s.flex}>
            <button type="submit" data-primary disabled={busy}>
              应用
            </button>
            <button
              type="button"
              className={s.quietAction}
              onClick={() => cancelCorrection()}
            >
              取消
            </button>
          </div>
          {feedback}
          {options}
        </form>
      ) : !reviewing ? (
        <>
          {options}
          <textarea
            aria-label="批量原文"
            rows={6}
            value={text}
            readOnly={busy}
            placeholder="粘贴鸟单，每行一个名称"
            aria-describedby="batch-note"
            onChange={(e) => {
              write(e.target.value);
              msg("");
            }}
          />
          <div className={s.flex}>
            {busy ? (
              <button onClick={cancel}>取消查询 · {progress}%</button>
            ) : (
              <>
                <button
                  data-primary
                  disabled={!text || !gen}
                  onClick={() => run()}
                >
                  查询鸟单
                </button>
                {draft && (
                  <button
                    className={s.quietAction}
                    onClick={() => {
                      write(submitted);
                      drafting(false);
                      msg("");
                      resume();
                    }}
                  >
                    返回结果
                  </button>
                )}
              </>
            )}
          </div>
          {feedback}
          <small id="batch-note">
            逐行精确匹配，保留重复和空行。仅本页暂存。重新查询将替换校正，切换条件或数据包会清除结果。
          </small>
        </>
      ) : (
        <>
          <div className={s.checkbar}>
            <button
              ref={filterBtn}
              aria-pressed={only}
              onClick={() => {
                filter(!only);
                more(40);
                msg(
                  !only
                    ? "共 " + lines.length + " 行，复制包含全部"
                    : "共 " + lines.length + " 行",
                );
                fallback("");
                resume();
              }}
            >
              只看异常 · {issues.length}
            </button>
            <button
              disabled={!undo.length}
              onClick={() => {
                replace(undo.at(-1)!, false);
                history(undo.slice(0, -1));
              }}
            >
              撤销
            </button>
            <button
              onClick={async () => {
                const str = tsv(lines, out, strict, input, opts);
                try {
                  await navigator.clipboard.writeText(str);
                  msg("已复制全部 " + lines.length + " 行");
                } catch {
                  fallback(str);
                  msg("请选中下方文本复制");
                }
              }}
            >
              复制全部 TSV
            </button>
          </div>
          <div className={s.reviewInfo}>
            {feedback}
            <button
              onClick={() => {
                drafting(true);
                msg("");
                fallback("");
                requestAnimationFrame(() =>
                  panel.current?.querySelector("textarea")?.focus(),
                );
              }}
            >
              编辑原文
            </button>
          </div>
          {manual && (
            <textarea
              autoFocus
              readOnly
              aria-label="鸟单 TSV"
              value={manual}
              onFocus={(e) => e.target.select()}
            />
          )}
          {only && !issues.length && <p>已无异常，关闭筛选可查看全部。</p>}
          {limited && options}
          <table className={s.ledger} aria-label="批量查询结果">
            <thead>
              <tr>
                <th>行 · 原文</th>
                <th>状态</th>
                {out.map((l) => (
                  <th key={l}>{labels[l]}</th>
                ))}
                <th>改查</th>
              </tr>
            </thead>
            <tbody>
              {visible.slice(0, limit).map((line) => {
                const { names, state, issue, reference } = result(
                  line,
                  out,
                  strict,
                  input,
                  opts,
                );
                return (
                  <tr key={line.id} data-issue={issue || undefined}>
                    <td>
                      <b>{line.id}</b>　{line.raw}
                    </td>
                    <td>
                      {state}
                      {line.query !== line.raw && <div>改查 {line.query}</div>}
                      {reference && (
                        <details>
                          <summary>查看原名与范围</summary>
                          <Scope
                            {...reference}
                            cross={!!reference.source.ioc !== opts.targetIOC}
                            strict={strict}
                          />
                        </details>
                      )}
                      {line.hits.length > 1 && (
                        <details>
                          <summary>候选 {line.hits.length} · 核对</summary>
                          {line.hits.map(({ b, via }) => (
                            <div key={b.id} className={s.choice}>
                              <button
                                aria-pressed={line.pick === b.id}
                                onClick={() =>
                                  replace({
                                    ...line,
                                    pick: line.pick === b.id ? undefined : b.id,
                                  })
                                }
                              >
                                <span lang={via}>{b[via]}</span>
                                <br />
                                <i lang="la">{b.la}</i> · {b.family}
                                <br />
                                选此记录
                              </button>
                              {line.pick === b.id && (
                                <small>已选 · 再按可撤回</small>
                              )}
                              <details>
                                <summary>出处</summary>
                                <Range bird={b} />
                                <Citation bird={b} l={via} />
                              </details>
                            </div>
                          ))}
                        </details>
                      )}
                    </td>
                    {out.map((l, i) => (
                      <td
                        data-label={labels[l]}
                        data-empty={!names.some(Boolean) || undefined}
                        key={l}
                        lang={l}
                      >
                        {names[i] || "—"}
                      </td>
                    ))}
                    <td>
                      <button
                        data-fix={line.id}
                        aria-label={"校正 " + line.id}
                        onClick={() => startFix(line)}
                      >
                        校正
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visible.length > limit && (
            <button onClick={() => more(limit + 40)}>
              继续显示 · 共 {visible.length} 行
            </button>
          )}
          {!limited && <p>{options}</p>}
        </>
      )}
    </div>
  );
}
