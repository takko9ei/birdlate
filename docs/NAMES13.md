> 0.13 历史验收，已由 [0.14](NAMES14.md) 取代。当前公共等范围补名为五组，另支持浏览器内直接导入。

# 0.13 名称与范围验收

2026-12-31 UTC。基线 4796358。根因是构建阶段把示例字段写入了单条分类记录，查名又只访问所选名录的索引。现移除这些字段及相关别名。已安装旧包先投影到获准字段再参与检索，原个人快照保留。

## 公共数据

默认优先检索所选输入表。没有精确记录或重名冲突时查询另一表的索引，优先精确命中，单条保留局部候选。来源、目标分别以版内 ID 解析。索引规范化不改原文。批量走相同的精确判定和目标输出规则。单条英文漏一词时仅在未命中后用最长词的前 40 个候选做有序比对，不能保证召回，批量不做拼写建议。部分词两边都有结果时只列优先表。当前保留独立来源元数据、同包分表索引和内嵌名称投影，尚无独立可热插拔的语言包。

[来源及许可](SOURCES.md) · [范围证据](SCOPE.md) · [逐表统计](coverage13.json)。用 python tools/data/coverage.py 重放。以下按各自名录去重的种数统计。可查指参与检索的原名记录，包括待选和冲突，不代表一词能唯一确定物种。

|目标|语种|本表可查|已核补名|日常缺名|日常覆盖|
|---|---|---:|---:|---:|---:|
|AviList v2026|英文、学名各|11172|0|0|100%|
|AviList v2026|中文、日文各|0|6|11166|0.0537%|
|IOC 15.2|英文、学名各|11250|0|0|100%|
|IOC 15.2|中文|11208|0|42|99.6267%|
|IOC 15.2|日文|10704|0|546|95.1467%|

AviList 目标下仍能从 IOC 检索中文 11208 种、日文 10704 种。中文分为等范围 6、已知范围变化 6、待核 11196。日文分别为 6、4、10694。严格不补名，不从简繁推断地区。四语均有名的交集为 AviList 日常 6、严格 0，IOC 10704。跨表正向等范围覆盖 6/11172，反向 6/11250。另有 3 个拆并组涉及 4 个 AviList、6 个 IOC 对象。核查的是有限的明确关系，全局仍有未审同名风险。这六条不能计作额外的独立验收样本。

## Cornell 来源与个人使用

[AviList v2026](https://www.avilist.org/checklist/v2026/) · [年度说明](https://www.avilist.org/annual-avilist-update-v2026/) · [Explorer](https://explore.avilist.org/) · [元数据第 1、3 页](https://www.avilist.org/wp-content/uploads/2026/11/AviList_v2026_metadata_20Oct.pdf)。官方 97.7% 对齐比例不构成逐条关系。Explorer 的 117 套地区名称来自 eBird/Merlin。检查公开前端的 Basic/Extended CSV 导出逻辑，地区列是另加的选项，未把浏览器导出当成获准的原表。未完成逐个 CSV 导出比对。

[矩阵说明](https://ebird.freshdesk.com/en/support/solutions/articles/48000804865-bird-names-in-ebird) · [Cornell 使用条款](https://www.birds.cornell.edu/home/terms-of-use/)。没有确认第三方名称及派生包再分发权。未纳入仓库、公开构建、截图或恢复包。使用者仅在自己有权使用时下载两份文件至仓库外。先依 README 安装依赖。以下命令在仓库根目录使用独立本机端口，输出必须为仓库外的新目录。不要将该目录部署、同步或提交。此入口与线上存储隔离，公共客户端拒绝个人包。没有实现手机浏览器内直接导入工作簿。

1. [AviList Extended](https://www.avilist.org/wp-content/uploads/2026/10/AviList-v2026-20Oct2026-extended-version.xlsx) 摘要 df031d392b766673ce8a9eb37b8e57a91baabf9576b6b2bcfd6cf9aa4902797d。
2. [eBird 27 Oct 2026](https://cornell.box.com/s/fjp112mh25nlvbyr1p28r9ya7nriblls) 摘要 989a1c4e9524c6b0fb3b8a69f99bad98f80706cd183e934bc620c6dd24e70e62。

```sh
.venv/bin/python tools/data/local_names.py --accept-local-terms ~/Downloads/extended.xlsx ~/Downloads/matrix.xlsx ~/birdlate-private
python -m http.server 4197 --bind 127.0.0.1 --directory ~/birdlate-private
```

用 http://127.0.0.1:4197/ 。Extended 种级记录要求 Clements v2026 English 非空、Cornell code 与 Avibase ID 齐全，且短表序号和学名一致，共 11144 个可核键。只读 Sparse 的 species，species_code 和 bio_concept_code 同时匹配，后者是实际工作簿的概念字段。未使用 Fleshed、同学名推导、第三方 same 或 IOC v2025 对照外推。读取 Chinese, Simple 及 Japanese，均保留来源原文，不指定中文地区。初次读到中文 11143、日文 10557 个非空值。剔除一条文字系统异常的日文待核项，保留 10556。覆盖只描述本地名称条数，不能代替公共范围审校。下一步需要获准的 IOC 15.2 逐项概念版本标识，或明确覆盖派生数据的地区表许可。

## 回归与恢复

[手机](390.png) · [桌面](1280.png) · [拆并](scope-1280.png) · [批量](batch-1280.png)。云 Linux Chromium，未验证 iOS 主屏幕、Windows、Firefox 或本轮 WebKit。未部署。生产子路径测试需要分别将旧版和当前 Pages 静态目录放在两个独立目录的 birdlate/ 下，当前目录用 4189 端口提供 HTTP。PUBLISHED_SITE、CURRENT_SITE 均指向各自上级目录的绝对路径。PRIVATE_SITE 可单独指向个人根目录，缺少文件时相应测试跳过。

```sh
npm run build:pages
PAGES_TEST=1 PUBLISHED_SITE=/tmp/previous CURRENT_SITE=/tmp/current npm run e2e -- tests/deployment.spec.ts tests/sources.spec.ts --project chromium --workers=1
```

线上 dual-2.birdlate SHA-256 e5c47090cc4be316ceac75e3f542cb8dffc0583caca99f9c01eae3edcba22a40 与旧版验收静态包一致。在本地 /birdlate/ 安装旧版，收藏后替换站点文件并等待控制器交接。坏块拒绝，旧包仍就绪，重试升级 dual-4、断网关闭重开、收藏待复核、回退 dual-2、漏词非确定结果通过。新安装与同源更新 dual-5 后断网重开通过。dual-3 历史元数据兼容但本轮没有单独实测。个人导入单独实测离线重开和日文查询。初轮根路径测试两项断言沿用原有行为，已改为核查预览的源与目标版本以及已知范围变化的手选仍待核，分别重跑通过。1000 行不同 IOC 学名一次本地检索 715 ms，连并发单查和显示 1213 ms，不代表真机 P95。

- dual-4 SHA-256 e723a749956a7feb16133e504bfabf32f4722b220b498a3c20faf4843d7b301b
- dual-5 SHA-256 cb1606d067dc6ff8ae87e3e2213e99e3021b4b333c940d6195c42f85b55f6cc5
