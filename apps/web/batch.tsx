import { Scope, Evidence, Range } from "./evidence";
import { useState, useRef, useEffect } from "react";
import { labels, type Hits } from "../../packages/core";
import { split, result, tsv, type Line } from "../../packages/core/batch";
import { usePrefs } from "./preferences";
import s from "./ui.module.css";
let sequence = 0;
export function Batch({
  worker,
  gen,
  sparse,
  opts,
}: {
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
  const [editing, editRow] = useState<number>();
  const [draft, showDraft] = useState(false);
  const source = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLDetailsElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const hasResults = lines.length > 0;
  const showSource = !hasResults || draft;
  function focusRow(id?: number) {
    requestAnimationFrame(() => {
      if (
        !panel.current?.open ||
        (document.activeElement !== document.body &&
          !panel.current.contains(document.activeElement))
      )
        return;
      const target = panel.current.querySelector<HTMLButtonElement>(
        `[data-edit="${id}"]`,
      );
      (target ?? filterButton.current)?.focus();
    });
  }
  function cancelEdit(id: number) {
    editRow(undefined);
    focusRow(id);
  }
  const busy = progress !== undefined;
  const handler = useRef<(e: MessageEvent) => void>(() => {});
  function cancel() {
    worker.postMessage({ batch: ++sequence });
    handler.current = () => {};
    tick(undefined);
  }
  function clear() {
    cancel();
    editRow(undefined);
    showDraft(false);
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
    const resolved = only && !result(line, out, strict, input, opts).issue;
    msg(resolved ? `第 ${line.id} 行已匹配，已移出异常列表` : "");
    if (save && (resolved || editing !== undefined)) {
      editRow(undefined);
      focusRow(line.id);
    }
    fallback("");
  }
  function run(edit?: Line) {
    const next = edit ? [edit] : split(text);
    fallback("");
    if (next.length > 1000 || next.some((l) => l.query.length > 180)) {
      msg("每次最多 1000 行，每行最多 180 字符。请分段查询。");
      return;
    }
    if (!edit) clear();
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
        set(next.map((l, i) => ({ ...l, hits: d.rows[i] as Hits })));
        msg(next.length + " 行 · 本地检索 " + d.ms + " ms");
        // Never pull focus out of a concurrent single lookup.
        focusRow();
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
  return (
    <details ref={panel} className={s.batch}>
      <summary>
        <span>批量查名</span>
        <span className={s.return}>返回单查</span>
      </summary>
      <div className={s.context}>
        <p className={s.batchScope}>
          {ioc ? "IOC 15.1" : "AviList v2026"}
          {ioc !== opts.targetIOC &&
            (opts.targetIOC ? " → IOC 15.1" : " → AviList v2026")}{" "}
          · {strict ? "严格" : "日常"} ·
          {input.length === 4
            ? " 自动识别"
            : " 搜索" + input.map((l) => labels[l]).join("、")}{" "}
          → {out.map((l) => labels[l]).join("、")}
        </p>
        {hasResults && (
          <button
            disabled={busy || editing !== undefined}
            aria-expanded={draft}
            onClick={() => {
              showDraft(!draft);
              if (!draft) requestAnimationFrame(() => source.current?.focus());
            }}
          >
            {draft ? "收起原文" : "编辑原文"}
          </button>
        )}
      </div>
      {showSource && (
        <>
          <textarea
            ref={source}
            aria-label="批量原文"
            rows={4}
            value={text}
            placeholder="粘贴鸟单，每行一个名称"
            aria-describedby="batch-note"
            onChange={(e) => {
              clear();
              write(e.target.value);
            }}
          />
          <small id="batch-note">
            逐行精确匹配 · 结果仅本页暂存。修改原文、设置或数据包会清除结果。
          </small>
        </>
      )}
      <div className={s.flex}>
        {busy ? (
          <button onClick={cancel}>取消查询 · {progress}%</button>
        ) : (
          !hasResults && (
            <button
              aria-pressed="true"
              disabled={!text || !gen}
              onClick={() => run()}
            >
              查询鸟单
            </button>
          )
        )}
        {!!lines.length && (
          <>
            <button
              disabled={busy || editing !== undefined || !undo.length}
              onClick={() => {
                replace(undo.at(-1)!, false);
                history(undo.slice(0, -1));
              }}
            >
              撤销
            </button>
            <button
              ref={filterButton}
              disabled={busy || editing !== undefined}
              aria-pressed={only}
              onClick={() => {
                filter(!only);
                grid.current?.scrollTo(0, 0);
                more(40);
              }}
            >
              只看异常 · {issues.length}
            </button>
            <button
              disabled={busy || editing !== undefined}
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
          </>
        )}
      </div>
      <p className={s.feedback} role="status">
        {message}
        {only && !issues.length && " · 已无异常，关闭筛选可查看全部"}
      </p>
      {manual && (
        <textarea
          readOnly
          aria-label="鸟单 TSV"
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
      {!!lines.length && (
        <div className={s.grid} ref={grid}>
          <table aria-label="批量查询结果">
            <thead>
              <tr>
                {[
                  "行 · 原文",
                  ...out.map((l) => labels[l]),
                  "状态",
                  "校正",
                ].map((t) => (
                  <th scope="col" key={t}>
                    {t}
                  </th>
                ))}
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
                  <tr
                    key={line.id}
                    data-issue={issue || undefined}
                    data-empty={!names.some(Boolean) || undefined}
                  >
                    <td>
                      <b>{line.id}</b>　{line.raw}
                    </td>
                    {names.map((v, i) => (
                      <td
                        data-label={labels[out[i]]}
                        lang={out[i]}
                        key={out[i]}
                      >
                        {v || "—"}
                      </td>
                    ))}
                    <td data-label="状态">
                      {state}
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
                        <details className={s.evidence}>
                          <summary>核对候选出处</summary>
                          {line.hits.map(({ b, via }) => (
                            <div key={b.id}>
                              <i lang="la">{b.la}</i> · {b.family}
                              <br />
                              <span lang={via}>{b[via]}</span> ·{" "}
                              {b.ioc ? "IOC 15.1" : "AviList v2026"}
                              <Range bird={b} />
                              <Evidence bird={b} l={via} />
                            </div>
                          ))}
                        </details>
                      )}
                      {line.query !== line.raw && <div>改查 {line.query}</div>}
                    </td>
                    <td>
                      {line.hits.length > 1 && (
                        <select
                          disabled={busy || editing !== undefined}
                          aria-label={"候选 " + line.id}
                          value={line.pick ?? ""}
                          onChange={(e) =>
                            replace({
                              ...line,
                              pick: Number(e.target.value) || undefined,
                            })
                          }
                        >
                          <option value="">不选择</option>
                          {line.hits.map(({ b }) => (
                            <option key={b.id} value={b.id}>
                              {b.la} · {b.family}
                            </option>
                          ))}
                        </select>
                      )}
                      {editing === line.id ? (
                        <form
                          className={s.correction}
                          onKeyDown={(e) => {
                            if (e.nativeEvent.isComposing) {
                              e.stopPropagation();
                              return;
                            }
                            if (e.key === "Escape") {
                              e.stopPropagation();
                              e.preventDefault();
                              if (!busy) cancelEdit(line.id);
                            }
                          }}
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (busy) return;
                            const query = String(
                              new FormData(e.currentTarget).get("query"),
                            );
                            if (query === line.query) cancelEdit(line.id);
                            else run({ ...line, query });
                          }}
                        >
                          <label>
                            第 {line.id} 行改查
                            <input
                              autoFocus
                              name="query"
                              defaultValue={line.query}
                              maxLength={180}
                              readOnly={busy}
                              onFocus={(e) => e.currentTarget.select()}
                            />
                          </label>
                          <button type="submit" disabled={busy}>
                            应用
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (busy) cancel();
                              cancelEdit(line.id);
                            }}
                          >
                            取消
                          </button>
                        </form>
                      ) : (
                        <button
                          disabled={busy || editing !== undefined}
                          data-edit={line.id}
                          aria-label={"校正 " + line.id}
                          onClick={() => {
                            editRow(line.id);
                            msg("");
                            fallback("");
                            showDraft(false);
                          }}
                        >
                          校正
                        </button>
                      )}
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
        </div>
      )}
    </details>
  );
}
