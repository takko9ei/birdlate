import { useRef, useState } from "react";
import { create } from "zustand";
import Dexie from "dexie";
import { langs, labels, type Lang } from "../../packages/core";
import s from "./ui.module.css";
import type { Options } from "../../packages/core/personal";
type Preset = { name: string; out: Lang[] };
const builtins: Preset[] = [
  { name: "中日", out: ["zh", "ja"] },
  { name: "中日英", out: ["zh", "ja", "en"] },
  { name: "资料整理", out: langs },
];
const defaults: Options = {
  out: langs,
  input: langs,
  strict: false,
  ioc: false,
  tab: false,
  custom: [],
};
export const user = new Dexie("BirdLate-user");
user.version(1).stores({ prefs: "" });
export const db = user.table("prefs");
export const usePrefs = create(() => ({ options: defaults, temporary: false }));
const valid = (v: unknown): v is Lang[] =>
  Array.isArray(v) &&
  v.length > 0 &&
  new Set(v).size === v.length &&
  v.every((x) => langs.includes(x));
function temporary() {
  usePrefs.setState({ temporary: true });
}
export function normalized(v: Options): Options {
  const fix = (a: Lang[]) => a.map((l) => (String(l) === "zh-CN" ? "zh" : l));
  return {
    ...defaults,
    ...v,
    input: fix(v.input),
    out: fix(v.out),
    custom: v.custom.map((p: Preset) => ({ ...p, out: fix(p.out) })),
  };
}
export async function restore() {
  try {
    const [v, legacy] = await db.bulkGet(["options", "out"]);
    function migrate(a: unknown) {
      if (Array.isArray(a))
        a.forEach((x, i) => {
          if (x === "zh-CN") a[i] = "zh";
        });
    }
    migrate(legacy);
    migrate(v?.out);
    migrate(v?.input);
    if (Array.isArray(v?.custom))
      v.custom.forEach((p: Preset) => migrate(p.out));
    if (usePrefs.getState().options !== defaults) return;
    if (
      v &&
      valid(v.out) &&
      valid(v.input) &&
      Array.isArray(v.custom) &&
      v.custom.every((x: Preset) => typeof x.name === "string" && valid(x.out))
    )
      usePrefs.setState({ options: normalized(v) });
    else if (valid(legacy))
      usePrefs.setState({ options: { ...defaults, out: legacy } });
  } catch {
    temporary();
  }
}
export function save(change: Partial<Options>) {
  const options = { ...usePrefs.getState().options, ...change };
  if (!valid(options.input) || !valid(options.out)) return;
  usePrefs.setState({ options });
  void db.put(options, "options").catch(temporary);
}
export function Combinations() {
  const {
    options: { out, custom },
  } = usePrefs();
  const [draft, set] = useState(""),
    [edit, select] = useState<number | null>(null);
  const name = draft.trim();
  const duplicate = [...custom, ...builtins].some(
    (p, i) => i !== edit && p.name === name,
  );
  const [adding, add] = useState(false),
    [position, place] = useState<Lang>(),
    [naming, ask] = useState(false);
  const drag = useRef<{ l: Lang; y: number } | undefined>(undefined),
    moved = useRef(false);
  function move(l: Lang, i: number) {
    const next = out.filter((x) => x !== l);
    next.splice(i, 0, l);
    save({ out: next });
    place(undefined);
    requestAnimationFrame(() => document.getElementById("sort-" + l)?.focus());
  }
  function remove(l: Lang, index: number) {
    const next = out.filter((x) => x !== l);
    if (!next.length) return;
    place(undefined);
    save({ out: next });
    const neighbor = next[Math.min(index, next.length - 1)];
    const target = (next.length === 1 ? "sort-" : "remove-") + neighbor;
    requestAnimationFrame(() => document.getElementById(target)?.focus());
  }

  function append(l: Lang) {
    const next = [...out, l];
    const remaining = langs.find((x) => !next.includes(x));
    save({ out: next });
    if (!remaining) add(false);
    requestAnimationFrame(() =>
      document
        .getElementById(remaining ? "add-" + remaining : "sort-" + l)
        ?.focus(),
    );
  }

  function clear() {
    ask(false);
    select(null);
    set("");
  }
  return (
    <>
      <ol className={s.ordered}>
        {out.map((l, i) => (
          <li key={l} data-lang={l}>
            <button
              id={"remove-" + l}
              aria-label={"移除" + labels[l]}
              disabled={out.length === 1}
              onClick={() => remove(l, i)}
            >
              −
            </button>
            <span>{labels[l]}</span>
            <button
              id={"sort-" + l}
              title="拖动排序，或点击选择位置"
              aria-label={"调整" + labels[l] + "位置 · 排序"}
              aria-expanded={position === l}
              style={{ touchAction: "none", cursor: "grab" }}
              onPointerDown={(e) => {
                moved.current = false;
                drag.current = { l, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerCancel={(e) => {
                e.currentTarget
                  .closest("ol")
                  ?.querySelectorAll("li")
                  .forEach((row) => row.removeAttribute("data-drop"));
                drag.current = undefined;
              }}
              onPointerMove={(e) => {
                if (
                  !drag.current ||
                  drag.current.l !== l ||
                  Math.abs(e.clientY - drag.current.y) < 6
                )
                  return;
                moved.current = true;
                const el = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest("li[data-lang]");
                e.currentTarget
                  .closest("ol")
                  ?.querySelectorAll("li")
                  .forEach((row) =>
                    row.toggleAttribute("data-drop", row === el),
                  );
              }}
              onPointerUp={(e) => {
                const el = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest("li[data-lang]");
                e.currentTarget
                  .closest("ol")
                  ?.querySelectorAll("li")
                  .forEach((row) => row.removeAttribute("data-drop"));
                if (moved.current && el)
                  move(l, out.indexOf(el.getAttribute("data-lang") as Lang));
                drag.current = undefined;
              }}
              onClick={(e) => {
                if (e.detail && moved.current) return;
                place(position === l ? undefined : l);
              }}
            >
              排序
            </button>
            {position === l && (
              <div className={s.positionChoices}>
                <small>可拖动排序，也可选择位置。</small>
                移到第{" "}
                {out.map((_, j) => (
                  <button
                    className={s.quietAction}
                    key={j}
                    disabled={j === i}
                    onClick={() => move(l, j)}
                  >
                    {j + 1}
                  </button>
                ))}{" "}
                位
              </div>
            )}
          </li>
        ))}
      </ol>
      {out.length < langs.length && (
        <>
          <button
            className={s.quietAction}
            aria-expanded={adding}
            onClick={() => add(!adding)}
          >
            ＋ 添加语言
          </button>
          {adding && (
            <div>
              {langs
                .filter((l) => !out.includes(l))
                .map((l) => (
                  <button
                    className={s.quietAction}
                    id={"add-" + l}
                    key={l}
                    onClick={() => append(l)}
                  >
                    ＋ {labels[l]}
                  </button>
                ))}
            </div>
          )}
        </>
      )}
      <details>
        <summary>语言组合</summary>
        <div className={s.flex}>
          {builtins.map((p) => (
            <button
              className={s.quietAction}
              key={p.name}
              onClick={() => save({ out: p.out })}
            >
              {p.name}
            </button>
          ))}
        </div>
        {custom.map((p, i) => (
          <div className={s.flex} key={p.name}>
            <button
              className={s.quietAction}
              onClick={() => save({ out: p.out })}
            >
              {p.name}
            </button>
            <button
              className={s.quietAction}
              onClick={() => {
                ask(true);
                select(i);
                set(p.name);
              }}
            >
              重命名
            </button>
            <button
              className={s.quietAction}
              onClick={() => {
                save({ custom: custom.filter((x) => x !== p) });
                clear();
              }}
            >
              删除
            </button>
          </div>
        ))}
        {!naming ? (
          <button className={s.quietAction} onClick={() => ask(true)}>
            保存为新组合
          </button>
        ) : (
          <div className={s.flex}>
            <input
              autoFocus
              aria-label="组合名称"
              placeholder="组合名称"
              maxLength={24}
              value={draft}
              onChange={(e) => set(e.target.value)}
            />
            <button
              data-primary
              disabled={
                !name || duplicate || (edit === null && custom.length >= 1000)
              }
              onClick={() => {
                save({
                  custom:
                    edit === null
                      ? [...custom, { name, out }]
                      : custom.map((p, i) => (i === edit ? { ...p, name } : p)),
                });
                clear();
              }}
            >
              {edit === null ? "保存当前组合" : "确认改名"}
            </button>
            <button className={s.quietAction} onClick={clear}>
              取消
            </button>
            {duplicate && <small>名称已存在</small>}
          </div>
        )}
      </details>
    </>
  );
}
