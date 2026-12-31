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
      IOC 15.2 · Distribution.tsv · {area}
    </small>
  ) : null;
}
export function Evidence({ bird, l }: { bird: Bird; l: Lang }) {
  return (
    <details>
      <summary>出处</summary>
      {bird.ioc ? (
        <>
          <a href="https://doi.org/10.48580/d4g8">IOU · IOC 15.2</a> ·{" "}
          {bird.ioc} ·{" "}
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
          {" "}
          <a href="https://doi.org/10.48580/d4g8">IOU · IOC 15.2</a> ·
          Phoenicurus_fuliginosus · VernacularName.tsv /{" "}
          {l === "zh" ? "zho · 节选并列原名之一，未标地区" : "jpn"} ·
          已核等范围补名
        </>
      )}
    </details>
  );
}
export function Scope({
  edge,
  cross,
  source,
}: {
  edge: ScopeResult;
  cross: boolean;
  source: Bird;
}) {
  if (!cross && (edge.equivalent || edge.scope === "unknown")) return null;
  const dest = source.ioc ? "AviList" : "IOC";
  return (
    <aside>
      <strong>
        {edge.scope === "unknown"
          ? "目标范围待核"
          : edge.equivalent
            ? "已核等范围"
            : edge.scope === "broader"
              ? "此种在 " +
                dest +
                " 分为" +
                (edge.targets.length === 2 ? "两" : "三") +
                "个种"
              : "在 " + dest + " 归入较广范围"}
      </strong>
      <p>
        输入 · <i>{source.la}</i> · {edge.from}
      </p>
      {!edge.equivalent && (
        <p>
          {cross
            ? "目标译名留空，不能据同名认定等价。"
            : "范围不同，以下译名仅属输入名录。"}
        </p>
      )}
      {edge.targets.length > 0 && (
        <>
          <p>
            {edge.complete ? "本事件候选齐全" : "候选待核"} ·{" "}
            {edge.targets.length} 项
          </p>
          {edge.targets.map((t) => (
            <div key={t.id}>
              <i>{t.la}</i> · {t.id} · {t.bird.family}
              <Range bird={t.bird} />
              {cross && edge.scope === "broader" && (
                <details>
                  <summary>查看候选原记录 · {t.bird.en}</summary>
                  <p>仅供核对，不能由较广输入自动认定此种。</p>
                  {t.bird.ioc && (
                    <>
                      <div lang="ja">{t.bird.ja ?? "日语缺名"}</div>
                      <div>未分地区 · {t.bird.zh ?? "中文缺名"}</div>
                    </>
                  )}
                  <Evidence bird={t.bird} l="en" />
                </details>
              )}
            </div>
          ))}
          <small>
            <a href={edge.url}>{edge.evidence}</a>
          </small>
        </>
      )}
    </aside>
  );
}
export function House() {
  return (
    <aside>
      <strong>历史案例 · 2024 年 House Wren 拆分</strong>
      <p>
        拆分前名录未安装。Cornell 列出七个相关种，以下是 IOC 15.2
        的参考记录。旧名不能自动选成其中一个，反向也不作为等价旧译名。
      </p>
      {ledger.wrens.map((b) => (
        <p key={b.id}>
          {b.en} · <i>{b.la}</i>
          <br />
          <small>{concept(b)}</small>
        </p>
      ))}
      <a href="https://www.allaboutbirds.org/guide/Northern_House_Wren/overview">
        Cornell Lab · Northern House Wren · Cool Facts
      </a>
    </aside>
  );
}
