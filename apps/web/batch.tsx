import { Scope } from "./evidence";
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
  const busy = progress !== undefined;
  const handler = useRef<(e: MessageEvent) => void>(() => {});
  function cancel() {
    worker.postMessage({ batch: ++sequence });
    handler.current = () => {};
    tick(undefined);
  }
  function clear() {
    cancel();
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
    msg("");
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
      else set(next.map((l, i) => ({ ...l, hits: d.rows[i] as Hits })));
      msg(next.length + " 行 · 本地检索 " + d.ms + " ms");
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
    <details className={s.batch}>
      <summary>批量查名</summary>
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
      <textarea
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
      <div className={s.flex}>
        {busy ? (
          <button onClick={cancel}>取消查询 · {progress}%</button>
        ) : (
          <button
            aria-pressed="true"
            disabled={!text || !gen}
            onClick={() => run()}
          >
            查询鸟单
          </button>
        )}
        {!!lines.length && (
          <>
            <button
              disabled={busy || !undo.length}
              onClick={() => {
                replace(undo.at(-1)!, false);
                history(undo.slice(0, -1));
              }}
            >
              撤销
            </button>
            <button
              aria-pressed={only}
              onClick={() => {
                filter(!only);
                more(40);
              }}
            >
              只看异常 · {issues.length}
            </button>
            <button
              disabled={busy}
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
      <p role="status">{message}</p>
      {manual && (
        <textarea
          readOnly
          aria-label="鸟单 TSV"
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
      {!!lines.length && (
        <div className={s.grid}>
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
                  <tr key={line.id} data-issue={issue || undefined}>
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
                      {line.query !== line.raw && <div>改查 {line.query}</div>}
                    </td>
                    <td>
                      {line.hits.length > 1 && (
                        <select
                          disabled={busy}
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
                      <button
                        disabled={busy}
                        aria-label={"校正 " + line.id}
                        onClick={() => {
                          const query = prompt(
                            "仅改查第 " + line.id + " 行，保留原文",
                            line.query,
                          );
                          if (query !== null && query !== line.query)
                            run({ ...line, query });
                        }}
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
        </div>
      )}
    </details>
  );
}
