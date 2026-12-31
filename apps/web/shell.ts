import { useCallback, useEffect, useRef, useState } from "react";

type State =
  | "等待接管"
  | "正在核对"
  | "已核对"
  | "版本已变化"
  | "资源不完整"
  | "未收到回复"
  | "未完成接管"
  | "无法注册"
  | "不支持";
const deadline = 4000;

// Activation, control of this document and availability of its exact assets are
// separate conditions. Every new check invalidates all earlier ports/listeners.
export function useShell(asset: string) {
  const [state, set] = useState<State>("等待接管");
  const cancel = useRef(() => {});
  const check = useCallback(() => {
    cancel.current();
    const container = navigator.serviceWorker;
    if (!container) {
      set("不支持");
      return;
    }
    const scope = new AbortController();
    const { signal } = scope;
    let timer: number | undefined;
    let port: MessagePort | undefined;
    const close = () => {
      scope.abort();
      clearTimeout(timer);
      port?.close();
    };
    cancel.current = close;
    function finish(s: State) {
      if (signal.aborted) return;
      close();
      set(s);
    }
    function inspect(attempt: number) {
      if (signal.aborted) return;
      clearTimeout(timer);
      port?.close();
      const sw = container.controller;
      if (!sw) {
        set("等待接管");
        timer = window.setTimeout(() => finish("未完成接管"), deadline * 3);
        container.ready
          .then((r) => {
            if (signal.aborted) return;
            if (container.controller) inspect(0);
            else r.active?.postMessage({ claim: true });
          })
          .catch(() => finish("无法注册"));
        return;
      }
      // WebKit can retain an activating snapshot across a navigation. Require
      // the actual controller to answer for this page's bundle instead.
      if (sw.state === "redundant") return finish("未完成接管");
      set("正在核对");
      const channel = new MessageChannel();
      port = channel.port1;
      function lost() {
        if (signal.aborted || port !== channel.port1) return;
        if (attempt === 0) inspect(1);
        else finish("未收到回复");
      }
      port.onmessage = ({ data }) => {
        if (
          signal.aborted ||
          port !== channel.port1 ||
          container.controller !== sw ||
          sw.state === "redundant"
        )
          return;
        finish(
          data === true
            ? "已核对"
            : data === "changed"
              ? "版本已变化"
              : "资源不完整",
        );
      };
      port.onmessageerror = lost;
      timer = window.setTimeout(lost, deadline);
      try {
        sw.postMessage({ asset, protocol: 2, attempt }, [channel.port2]);
      } catch {
        lost();
      }
    }
    inspect(0);
  }, [asset]);
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) {
      set("不支持");
      return;
    }
    const visible = () => {
      if (!document.hidden) check();
    };
    sw.addEventListener("controllerchange", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", visible);
    check();
    return () => {
      cancel.current();
      sw.removeEventListener("controllerchange", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [check]);
  function retry() {
    check();
    if (navigator.serviceWorker && !navigator.serviceWorker.controller)
      void navigator.serviceWorker
        .register(import.meta.env.BASE_URL + "sw.js", {
          scope: import.meta.env.BASE_URL,
        })
        .then(check, () => {
          if (!navigator.serviceWorker.controller) {
            cancel.current();
            set("无法注册");
          }
        });
  }
  return {
    offline: state === "已核对",
    updated: state === "版本已变化",
    check,
    state,
    retry,
  };
}
