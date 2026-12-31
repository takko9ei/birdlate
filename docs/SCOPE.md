> 0.16 补充 [非等范围参考与证据链](SCOPES16.md)，历史说明见下文。

> 0.15 已通过版次原件和概念编号核对。当前来源、CC BY-NC 非商业限制与实际覆盖见 [0.15 证据](CONCEPTS15.md)。下文为历史记录。

# 0.14 范围与独立核验台账

> 2026-12-31 复核。以下 IOC 端指 GBIF 归档，标注 15.2，种级顺序却与 15.1 一致。白鹭两版概念 ID 有冲突，已撤销公共等范围关系。其余五项同时通过两版核对，详见 [版次审计](NAMES14.md)。

本轮复核日期 2026-12-30（云端 UTC）。基础归档、原始摘要、版权和引用见 [SOURCES.md](SOURCES.md)。AviList Core Team (2026) 的 [v2026](https://www.avilist.org/checklist/v2026/) 为 CC BY 4.0。IOU (2026) 的 [GBIF ColDP](https://doi.org/10.48580/d4g8) 为 CC BY 4.0，metadata.yaml 指向 IOC.ML.15.2。只重组原表物种标识、名称、少数分布及最终决定的事实。跨表边为本项目核对结论，未获外部专家签核。

## 明确列出的事件

输入端与目标端均为种级，键分别为 av2026 加原表序号和 ioc15.2 加 NameUsage.tsv 原 ID。限定在这两个版本，候选齐全只指该清单事件的对应端点。一个组的每个端点均能反查，包含较多成员的一侧每个成员相对单一对象范围较窄。没有自动跨版传递。

|AviList 序号|IOC 版内 ID|证据与结论|
|---|---|---|
|6004|Apus_affinis、Apus_nipalensis|Decision summaries SORT 8，2026-051。并入前者。同一学名在两表指向不同范围。|
|6482|Ocreatus_underwoodii、Ocreatus_peruanus、Ocreatus_addae|SORT 9，2026-020、2025-0293。后两种并入第一种，annae 在 IOC 位于 addae 下。|
|4133、4134|Tringa_semipalmata|SORT 7，2026-067。IOC 下有 semipalmata 与 inornata 两亚种，AviList 分列两种。亚种只作核对线索。|
|27919|Phoenicurus_fuliginosus|[Avibase 1850B440](https://avibase.bsc-eoc.org/species.jsp?avibaseid=1850B440B1436E49)，两版同为概念 v1。|
|27897|Tarsiger_cyanurus|[Avibase E54B8DEE](https://avibase.bsc-eoc.org/species.jsp?avibaseid=E54B8DEE06ACE380&lang=EN)，两版同为概念 v1。|
|545|Anas_platyrhynchos|[Avibase 85625D75](https://avibase.bsc-eoc.org/species.jsp?avibaseid=85625D75)，两版同为概念 v1。|
|9248|Alcedo_atthis|[Avibase 9505E03D](https://avibase.bsc-eoc.org/species.jsp?avibaseid=9505E03D)，两版同为概念 v1。|
|29783|Passer_montanus|[Avibase C22FBF8D](https://avibase.bsc-eoc.org/species.jsp?avibaseid=C22FBF8D)，两版同为概念 v2。|

最后五项的 AVIBASE ID 和两版树链接的概念 ID 及版本一致。仅逐页核对事实，不分发页面或提取其名称。IOC 的 zho 名称未标地区，日常补名也只进入未分地区栏。Distribution.tsv 四个候选保留原表区域缩写，取非 nonbreeding 行，仅供辨认。

[IOC 15.2 比较表](https://www.worldbirdnames.org/IOC_15.2_vs_other_lists.xlsx) 的 Explanatory notes 和首行均指 AviList **v2025**，不适用。未确认该工作簿再分发授权，不随包提供。SHA-256 为 1637a5b4948bec487ebc586924ecb4426811f0b645c9dfa73c17037d3b7147d3。

[House Wren](https://www.allaboutbirds.org/guide/House_Wren/overview) 已转至 Northern House Wren。Cornell Cool Facts 载明 2024 年分为两广布种和五加勒比种。七个参考名来自 IOC 15.2，未创建不存在的历史 ID，没有旧版包、反向等价翻译或可确认的历史迁移。此案例、Avibase 五个正例、两个实际重名及合成测试均不计入独立验收数。

## 独立验收与重放

tests/fixtures/external.json 手录四组外部英文名和学名事实、原网址及页面 SHA-256。N01 香港观鸟会，N02 至 N04 Cornell Lab。W01 用 N03 页面独立记载的 Willet 两候选，另测范围变宽时无默认译名。按断言场景共 5 条，其中 1 个风险场景，涉及 4 个页面，距 500 / 100 目标还差 495 / 99。W01 只外核拆分成员，不把外部页面当 IOC 版次依据。来源可能共享分类研究，未作独立专家复审。未抓取整表或随包提供这些网页。

1. 在仓库根目录运行 python tools/data/review.py --check 核对提交的 ledger。规则在 tools/data/review.py，端点从锁定提取物按 ID 取出。修改审校记录后运行 python tools/data/review.py，再审查 packages/core/reviewed.json 差异。禁止修改旧版 ID 来绕过失败。
2. 可选原件复核用本地私有目录。放入 SOURCES.md 所列的 a.xlsx、ioc04.zip 以及五个 Avibase 页面 wr9、bt9、85625D75、9505E03D、C22FBF8D，Cornell 的 house9 和 external.json 中按 file 命名的四份原始页面。运行 python tools/data/review.py private 后查看 git diff。原件或外部页面可能更新，摘要不符需复查，不自动认可。网页和比较表不入库。
3. 对应网页核查时 SHA-256 如下。wr9 为 267b12bfc62ab9558faa49a975bb76940ced3340fe0e28b3d71e73109cdb5f9d，bt9 为 197f12380533af36e9dbcd275354c92142303ba722aa2f01e4cbc0d4d0d95634，house9 为 8a3078fceec105014515b68aa1a8aa1c2f1ff20089634447973c32362f9b3623。重放时这三页核对字段，动态页面不以摘要作为唯一依据。
4. python -m pytest tests、npm test 和 tests/scope.spec.ts 分别核对适配结果、方向和输出边界、实际离线入口。未来新增版本须重审台账。现有 dual-1 至 dual-5 共用完全相同的种级 ID 与原文。
