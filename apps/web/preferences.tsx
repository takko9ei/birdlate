import { useState } from "react";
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
  function move(i: number) {
    const next = out.slice();
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    save({ out: next });
  }
  function clear() {
    select(null);
    set("");
  }
  return (
    <details>
      <summary>组合与顺序 · {out.length} 项</summary>
      <div className={s.flex}>
        {builtins.map((p) => (
          <button key={p.name} onClick={() => save({ out: p.out })}>
            {p.name}
          </button>
        ))}
      </div>
      <ol>
        {out.map((l, i) => (
          <li key={l}>
            <div className={s.order}>
              {labels[l]}
              {i > 0 && (
                <button aria-label={"上移" + labels[l]} onClick={() => move(i)}>
                  ↑ 上移
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      {custom.map((p, i) => (
        <div className={s.flex} key={p.name}>
          <button onClick={() => save({ out: p.out })}>{p.name}</button>
          <button
            onClick={() => {
              select(i);
              set(p.name);
            }}
          >
            重命名
          </button>
          <button
            onClick={() => {
              save({ custom: custom.filter((x) => x !== p) });
              clear();
            }}
          >
            删除
          </button>
        </div>
      ))}
      <div className={s.flex}>
        <input
          aria-label="组合名称"
          placeholder="组合名称"
          maxLength={24}
          value={draft}
          onChange={(e) => set(e.target.value)}
        />
        <button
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
        {edit !== null && <button onClick={clear}>取消</button>}
        {duplicate && <small>名称已存在</small>}
      </div>
    </details>
  );
}
