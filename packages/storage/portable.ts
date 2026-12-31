import previous from "./previous.json";
import catalog from "../../apps/web/catalog.json";
export type Release = (typeof catalog)[number];
export type Transfer = { header: string; file?: File; expected?: string };
export function approved(header: string) {
  const item = catalog.find((r) => r.header === header);
  if (!item) throw Error("未批准或不兼容的数据清单");
  return item;
}
export function installed(g: { version: string; sha: string }) {
  const item = catalog.find(
    (r) => r.package.version === g.version && r.package.sha === g.sha,
  );
  if (!item) {
    const old = previous.find(
      (p) => p.version === g.version && p.sha === g.sha,
    );
    if (old) return old;
    throw Error("版本不兼容");
  }
  return item.package;
}
// Only compare bounded bytes against build-time approval. Never use paths, sizes,
// keys or JSON supplied by a file to address storage or initiate network access.
async function resolve(bytes: ArrayBuffer) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return approved(
    Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join(""),
  );
}
async function bounded(
  path: string,
  max: number,
  signal: AbortSignal,
  progress?: (n: number) => void,
) {
  const response = await fetch(import.meta.env.BASE_URL + "data/" + path, {
    signal,
    redirect: "error",
    mode: "same-origin",
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok || !response.body)
    throw Error("无法读取同源文件，请检查网络");
  const reader = response.body.getReader();
  const buffer = new Uint8Array(max);
  let n = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > max) throw Error("数据超过上限");
      buffer.set(value, n - value.byteLength);
      progress?.(n);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return buffer.buffer.slice(0, n);
}
export async function latest(signal: AbortSignal) {
  return resolve(await bounded("latest.json", 65535, signal));
}
export async function inspect(file: Blob) {
  if (file.size < 8 || file.size > 24 * 1024 * 1024)
    throw Error("包体大小异常");
  const p = new DataView(await file.slice(0, 8).arrayBuffer());
  const n = p.getUint32(4);
  if (p.getUint32(0) !== 0x424c5031 || !n || n > 65535)
    throw Error("包格式不支持");
  const item = await resolve(await file.slice(8, 8 + n).arrayBuffer());
  if (file.size !== item.bytes || 8 + n + item.package.size !== file.size)
    throw Error("包长度不符");
  return item;
}
export async function obtain(request: Transfer, signal: AbortSignal) {
  const item = approved(request.header);
  const file =
    request.file ??
    new Blob([
      await bounded(
        item.package.version + ".birdlate",
        item.bytes,
        signal,
        (n) => postMessage({ loaded: n }),
      ),
    ]);
  if ((await inspect(file)).header !== request.header)
    throw Error("包与预览不一致");
  let offset = item.bytes - item.package.size;
  const parts = new Map<string, Blob>();
  for (const c of item.package.chunks) {
    parts.set(c.sha, file.slice(offset, offset + c.size));
    offset += c.size;
  }
  return parts;
}
