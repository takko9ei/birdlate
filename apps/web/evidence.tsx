import s from "./ui.module.css";
import {
  concept,
  type ScopeResult,
  type Bird,
  type Lang,
} from "../../packages/core";
import ledger from "../../packages/core/reviewed.json";
export function Range({ bird }: { bird: Bird }) {
  const area = ledger.ranges[bird.ioc as keyof typeof ledger.ranges];
  return area ? (
    <small style={{ display: "block" }}>
      GBIF IOC · Distribution.tsv · {area}
    </small>
  ) : null;
}
export function Evidence({ bird, l }: { bird: Bird; l: Lang }) {
  return (
    <details>
      <summary>出处</summary>
      <Citation bird={bird} l={l} />
    </details>
  );
}
export function Citation({ bird, l }: { bird: Bird; l: Lang }) {
  return (
    <>
      {bird.ioc ? (
        <>
          <a href="https://doi.org/10.48580/d4g8">
            IOU · IOC 15.1（GBIF 元数据误标 15.2）
          </a>{" "}
          · {bird.ioc} ·{" "}
          {l === "la"
            ? "NameUsage.tsv / accepted species"
            : "VernacularName.tsv / " +
              { zh: "zho", ja: "jpn", en: "eng" }[l] +
              " · 原表俗名，未标地区"}
        </>
      ) : l === "en" || l === "la" ? (
        <>
          <a href="https://doi.org/10.2173/avilist.v2026">
            AviList Core Team 2026
          </a>{" "}
          · 种 #{bird.id} ·{" "}
          {l === "en" ? "ENGLISH NAME: AVILIST" : "SCIENTIFIC NAME"}
        </>
      ) : (
        <>
          eBird 27 Oct 2026 · Sparse · {bird.local?.code} ·{" "}
          {bird.local?.concept} · {l === "zh" ? "Chinese, Simple" : "Japanese"}{" "}
          · 本机导入
        </>
      )}
    </>
  );
}
function RecordNames({ bird }: { bird: Bird }) {
  return (
    <div className={s.record}>
      {bird.ioc && (
        <div className={s.native}>
          {bird.zh && <b lang="zh">{bird.zh}</b>}
          {bird.ja && <b lang="ja">{bird.ja}</b>}
        </div>
      )}
      <span lang="en">{bird.en}</span> · <i lang="la">{bird.la}</i>
    </div>
  );
}
const description = {
  equal: "已核等范围",
  broader: "输入范围更广",
  narrower: "归入较广范围",
  overlap: "范围交叠",
  unknown: "目标范围待核",
};
export function Scope({
  edge,
  cross,
  source,
  strict,
  direct = false,
}: {
  edge: ScopeResult;
  cross: boolean;
  source: Bird;
  strict: boolean;
  direct?: boolean;
}) {
  if (!cross && (edge.equivalent || !edge.targets.length)) return null;
  if (edge.equivalent)
    return (
      <aside className={s.verified}>
        <details>
          <summary>
            已核等范围 · <i>{source.la}</i>
          </summary>
          {edge.from} → {edge.targets[0].id} ·{" "}
          <a href={edge.url}>{edge.evidence}</a>
        </details>
      </aside>
    );
  const origin = source.ioc ? "IOC 15.1" : "AviList v2026";
  const dest = source.ioc ? "AviList v2026" : "IOC 15.1";
  const included =
    edge.scope === "narrower" && edge.targets.length === 1 && edge.complete;
  return (
    <aside className={s.scope}>
      {direct ? (
        <div className={s.record}>
          <b lang="en">{source.en}</b> · <i lang="la">{source.la}</i>
        </div>
      ) : (
        <>
          <small>
            {origin} · 输入原名{source.ioc ? "（中文未分地区）" : ""}
          </small>
          <RecordNames bird={source} />
        </>
      )}
      <div className={s.caution}>
        <strong>{description[edge.scope]}</strong> ·{" "}
        {included
          ? "原名只指下方物种的一部分。"
          : edge.scope === "broader"
            ? "原名涉及多个物种，无法确定是哪一个。"
            : edge.scope === "overlap"
              ? "两版各有部分范围不同，不能直接互译。"
              : "证据不足，暂不能确定对应物种。"}
        {direct
          ? " 译名只按所选名录显示。"
          : strict
            ? " 严格模式下等价译名留空。"
            : ""}
      </div>
      {edge.targets.length > 0 && (
        <>
          <small>
            {dest} ·{" "}
            {included ? "归属物种（非等价译名）" : "相关记录，仅供核对"} ·{" "}
            {edge.complete ? "本事件候选齐全" : "候选可能不全"}
          </small>
          {edge.targets.map((t) => (
            <div key={t.id}>
              {edge.scope === "overlap" && t.relation && (
                <small>{description[t.relation]}</small>
              )}
              <RecordNames bird={t.bird} />
              {t.bird.ioc && (
                <details>
                  <summary>查看候选原记录 · {t.bird.en}</summary>
                  <Range bird={t.bird} />
                  <Evidence bird={t.bird} l="en" />
                </details>
              )}
            </div>
          ))}
        </>
      )}
      <details>
        <summary>来源和范围依据</summary>
        <p>
          {origin} · {edge.from} · {source.family}
        </p>
        {edge.evidence && (
          <>
            <a href={edge.url}>{edge.evidence}</a>
            <p>
              按两版所列亚种的概念编号核对。未列亚种时仅使用种级编号。共有单元不代表物种等价。
            </p>
            {edge.targets.map((t) => (
              <p key={t.id}>
                {t.la} · {t.proof}
              </p>
            ))}
            <a href="https://doi.org/10.2173/avilist.v2026">AviList Extended</a>{" "}
            · Avibase © Denis Lepage 2025 · CC BY-NC 4.0
          </>
        )}
        <p>
          <a href="https://doi.org/10.48580/d4g8">IOU · GBIF</a> · IOC 原名来自
          VernacularName.tsv，归档标注 15.2，实际对应 15.1。内部 ID 沿用旧标识。
        </p>
      </details>
    </aside>
  );
}
export function Historical({ query }: { query: string }) {
  const event = ledger.history.find((e) => e.query === query);
  if (!event) return null;
  return (
    <aside>
      <strong>历史案例 · {event.title}</strong>
      <p>
        拆分前名录未安装。下列 {event.records.length} 项仅供核对，以下是 IOC
        15.1 的参考记录。旧名不能自动选成其中一个，反向也不作为等价旧译名。
      </p>
      {event.records.map((b) => (
        <p key={b.id}>
          {b.en} · <i>{b.la}</i>
          <br />
          <small>{concept(b)}</small>
        </p>
      ))}
      <a href={event.url}>{event.source}</a>
    </aside>
  );
}
