import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  inspect,
  latest,
  type Release,
  type Transfer,
} from "../../packages/storage/portable";
import { slots, type Generation } from "../../packages/storage/pack";
import type { Entry } from "../../packages/core/personal";
import { save, usePrefs } from "./preferences";
import s from "./ui.module.css";
type Preview = {
  expected?: string;
  release: Release;
  file?: File;
  space?: number;
};
export function Updates({
  worker,
  active,
  busy,
  favorites,
}: {
  worker: Worker;
  active?: Generation;
  busy: boolean;
  favorites: Entry[];
}) {
  const [preview, set] = useState<Preview>();
  const [notice, msg] = useState<{ text: string; error?: boolean }>();
  const [reading, wait] = useState<"online" | "file">();
  const auto = !!usePrefs().options.checkUpdates;
  const current = useRef<
    | {
        ctrl: AbortController;
        timer: ReturnType<typeof setTimeout>;
        source: "online" | "file";
      }
    | undefined
  >(undefined);
  const checkButton = useRef<HTMLButtonElement>(null);
  const localInput = useRef<HTMLInputElement>(null);
  const stopButton = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<"online" | "file" | "stop" | undefined>(undefined);

  useLayoutEffect(() => {
    if (focusNext.current === "stop" && reading) stopButton.current?.focus();
    if (focusNext.current === "online" && !reading)
      checkButton.current?.focus();
    if (focusNext.current === "file" && !reading) localInput.current?.focus();
    focusNext.current = undefined;
  }, [reading]);

  function abortRead() {
    const job = current.current;
    current.current = undefined;
    if (job) {
      clearTimeout(job.timer);
      job.ctrl.abort();
    }
  }

  function reset() {
    abortRead();
    set(undefined);
    msg(undefined);
    wait(undefined);
  }

  function stop(timedOut: boolean) {
    const job = current.current;
    if (!job) return;
    if (!timedOut || document.activeElement === stopButton.current)
      focusNext.current = job.source;
    reset();
    msg(
      timedOut
        ? {
            error: true,
            text:
              job.source === "online"
                ? "检查更新超时。请重试或导入本地包。"
                : "读取本地包超时。请重新选择文件。",
          }
        : {
            text: job.source === "online" ? "已停止检查更新" : "已停止读取文件",
          },
    );
  }

  async function read(file?: File, background = false) {
    reset();
    const source = file ? "file" : "online";
    const trigger = file ? localInput.current : checkButton.current;
    if (!background && document.activeElement === trigger)
      focusNext.current = "stop";
    const ctrl = new AbortController();
    const job = {
      ctrl,
      source,
      timer: setTimeout(() => stop(true), 15000),
    } as const;
    current.current = job;
    wait(source);
    try {
      const release = file ? await inspect(file) : await latest(ctrl.signal);
      const estimate = await navigator.storage
        ?.estimate?.()
        .catch(() => undefined);
      const expected = (await slots()).active?.id;
      if (current.current !== job) return;
      if (active && expected !== active.id)
        throw Error("其他页面已切换，请重新加载并自检");
      if (background && release.package.sha === active?.sha) return;
      set({
        release,
        expected,
        file,
        space:
          estimate?.quota === undefined
            ? undefined
            : estimate.quota - (estimate.usage ?? 0),
      });
    } catch (e) {
      if (current.current === job)
        msg({
          text: e instanceof Error ? e.message : "无法读取数据包",
          error: true,
        });
    } finally {
      if (current.current === job) {
        // The Stop control disappears even when reading succeeds.
        if (document.activeElement === stopButton.current)
          focusNext.current = source;
        clearTimeout(job.timer);
        current.current = undefined;
        wait(undefined);
      }
    }
  }
  useEffect(() => {
    reset();
    if (auto && active && navigator.onLine) void read(undefined, true);
    return abortRead;
  }, [active?.id, auto]);
  const next = preview?.release.package;
  const affected = favorites.filter((f) => f.packageSha !== next?.sha);
  const low =
    preview &&
    preview.space !== undefined &&
    preview.space < preview.release.bytes;
  function install() {
    if (!preview || busy || low) return;
    const transfer: Transfer = {
      header: preview.release.header,
      file: preview.file,
      expected: preview.expected,
    };
    worker.postMessage({ action: "install", transfer });
    reset();
  }
  return (
    <section className={s.updates}>
      <h3>安装与更新</h3>
      <div className={s.offlineActions}>
        <button
          ref={checkButton}
          disabled={busy || !!reading}
          onClick={() => void read()}
        >
          检查数据更新
        </button>
        <label className={s.offlineFile}>
          导入本地包
          <input
            ref={localInput}
            disabled={busy || !!reading}
            type="file"
            accept=".birdlate"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void read(file);
            }}
          />
        </label>
      </div>
      {reading && (
        <div className={s.offlineActions}>
          <p role="status">
            {reading === "online" ? "正在检查更新…" : "正在读取本地包…"}
          </p>
          <button ref={stopButton} onClick={() => stop(false)}>
            停止读取
          </button>
        </div>
      )}
      {notice && <p role={notice.error ? "alert" : "status"}>{notice.text}</p>}
      {preview && next && (
        <div className={s.preview}>
          <b>
            {preview.file ? "本地文件" : "同源清单"} ·{" "}
            {active?.version ?? "无可用包"} → {next.version}
          </b>
          {preview.file && <p>所选文件 · {preview.file.name}</p>}
          <p>
            {next.sha === active?.sha
              ? "与当前包相同，可用于修复。"
              : preview.release.change}{" "}
            {next.release} · {next.species.toLocaleString()} 条版内物种记录 ·{" "}
            {next.chunks.length} 块
          </p>
          <p>
            {preview.release.bytes} B · 可用空间约{" "}
            {preview.space === undefined
              ? "未知"
              : Math.floor(preview.space / 1e6) + " MB"}{" "}
            · 兼容 {preview.release.client} · 独立包，无依赖
          </p>
          <p>
            已核准清单 · {next.sha.slice(0, 12)} ·
            安装时逐块校验。仅使用可信文件。
          </p>
          <small>{next.license}</small>
          <p>
            安装后待复核收藏 {affected.length}{" "}
            条，保留原快照。现有上一副本将被替换。
          </p>
          {affected.length > 0 && (
            <div className={s.affected}>
              {affected.map((e) => (
                <div key={e.release + e.conceptId}>
                  {e.raw} · {e.release} · {e.packageVersion}
                </div>
              ))}
            </div>
          )}
          {low && <p role="alert">空间不足，请先释放设备空间。</p>}
          <div className={s.offlineActions}>
            <button data-confirm disabled={busy || low} onClick={install}>
              {preview.file ? "确认导入" : "确认下载安装"}
            </button>
            <button
              onClick={() => {
                reset();
                (preview.file ? localInput : checkButton).current?.focus();
              }}
            >
              关闭预览
            </button>
          </div>
        </div>
      )}
      <details className={s.updatePolicy}>
        <summary>自动检查更新 · {auto ? "开启" : "关闭"}</summary>
        <label>
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => save({ checkUpdates: e.target.checked })}
          />
          启动时自动检查同源数据清单
        </label>
        <p>
          关闭后只在手动检查时读取清单。首装、手动下载及浏览器的应用更新独立进行。
        </p>
      </details>
    </section>
  );
}
