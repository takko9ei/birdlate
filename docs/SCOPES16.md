# 0.16 · 名录范围变化时怎样读结果

输入日文或中文仍优先展示命中的来源原名。若它只指向一个更广的物种，另列归属物种的原版英文和学名。反向查找列出分属的物种。范围交叠、子单元缺证、完全未对应分别提示。来源名保留原字形与并列写法，不据字形选地区。

用户选定名录内的直接命中仍可使用该版原名，旁列跨表限制。沿用原有最终决议中同学名异范围的防误选规则。跨表非等范围不提供确定结果的复制、放大、收藏或自动历史。可展开批量行查看，TSV 保留输入、空译名列和未决状态。严格模式也可查看参考。未增加任意挑选一个候选后强行等价的动作。

## 版次决定结论

2026-12-31 UTC 从已校验原件重放。AviList v2026 Extended 的最终物种及其紧随的亚种行、IOC 15.1 在 GBIF 归档的 accepted parentID、Avibase Bibliographic 2025 v1 的 IOC 15.1 页为本次依据。上游版本识别与署名见 [0.15](CONCEPTS15.md)。[1080](https://github.com/aviantaxonomy/Proposals-Public/blob/main/v2025/taxonomic/issues/1080.md) 和 [1070](https://github.com/aviantaxonomy/Proposals-Public/blob/main/v2025/taxonomic/issues/1070.md) 仅作为调查线索。未以提案或其他年份的名录替代最终父级。

| AviList v2026 | IOC 15.1 的 sort_order 与实际构成 | 结论 |
|---|---|---|
| #20288 Corvus corone · E4EE9AC4 | #7070 小嘴乌鸦 2 枚与 #7071 冠小嘴乌鸦 4 枚 | 两组概念编号互斥，合计覆盖 6 个亚种 |
| #20304 Corvus macrorhynchos · A9146F3B | #7073 大嘴乌鸦 8 枚与 #7074 丛林鸦、#7075 印度丛林鸦各 1 枚 | 合计覆盖 10 个亚种 |
| #20303 Corvus philippinus | #7076，两版种级 ID 均为 AC7128AC | 已单列，不属于上述 10 个单元 |
| #24373 Mixornis gularis | IOC 的 M. gularis 与 M. bornensis 各共享 12 和 3 个单元，双方均有落在其他物种内的单元 | 两条边均交叠，不选默认答案 |

## 重放、参数和保守边界

1. 以 tools/data/scopes.py 核对三个原始文件的 SHA-256、两版各 31024 个种及亚种编号唯一性、种级原序与版内 ID。GBIF 的属、种、亚种逐行校验级别和规范化名称。用明确的父级与工作表层级构造组成，不按同名跨表连线。
2. 优先保留 10959 对直接等范围种级 ID。对其余每个种以全部已列亚种编号为单元。没有列亚种时只使用该种自身的概念编号。只在两侧均有相同单元时连线。一个集合严格包含另一集合且差异单元在对表有另一明确归属才标包含。两侧差异都有其他归属才标交叠。子集合相同但种级编号不同仍待核。
3. 任何输入单元未能归位，保留已知参考但不宣称候选完整。完整仅指本版输入记录的单元已全部落入对版，不保证野外个体可鉴定。未覆盖旧版以外的名录、地理边界或全部分类学争议。样例和本次自动关系不计为新增独立科学验收。
4. [版本化证据](../packages/core/scopes16.json) 保存双侧版内键、序号、概念号、组成、共享编号、覆盖标志和方向。构建复算并与既有三个拆并事件核对。应用壳携带这张小表，只在 ID、名录键与原学名一致时使用。旧版数据包回退不回退应用壳及其证据规则。dual-6、dual-7 的文件摘要与 0.15 相同，原有用户库和偏好结构不变。

~~~sh
python tools/data/scopes.py private/bib.xlsx private/extended.xlsx private/ioc.zip
python tools/data/scopes.py --check
python -m pytest tests -q
npm test
npm run build:pages
~~~

## 覆盖与许可

AviList 213 个无种级等价对象（含既有 4 个事件端点）中，101 个仅较广、92 个仅较窄、2 个涉及交叠，5 个只对到部分单元、2 个范围不定、11 个无共同单元。此前待核的 209 个中 191 个现在可解释方向，18 个保留待核。IOC 291 个非等价对象中 239 个仅较窄、37 个仅较广、3 个涉及交叠、12 个待核。共 341 对，其中 331 对包含、3 对交叠、7 对仍未定性。没有用这些关系新增正式译名。原有中文 10917、日文 10469 的字段覆盖不变。

[Avibase Bibliographic Data 2025 v1](https://avibase.bsc-eoc.org/avibase_data_bibliographic_2025_v1.jsp) © 2025 Denis Lepage，提取概念编号并派生关系，[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)，含此材料的构建仅限非商业使用。[AviList Core Team 2026](https://doi.org/10.2173/avilist.v2026) 与 [IOU 经 GBIF](https://doi.org/10.48580/d4g8) 选取、重组的分类与名称字段仍为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。不附任何原工作簿或 Cornell 地区名表。

## 本轮验证

- Python 13 项、Vitest 19 项。双向检查 682 条有向记录，普通与严格跨表均禁止非等价填名。已校验双侧候选与三组既有最终决议一致。生产数据包 SHA-256 与 0.15 相同，更新应用壳即可获得新版参考信息。
- 本地 /birdlate/ 生产构建，Playwright Chromium、WebKit 各通过初装与断网重开、旧 dual-4 升级失败后重试及回退、等范围与歧义、跨科抽样、范围参考共 5 项。两项私人 Python 包测试按条件跳过。未在公网部署。根路径 Chromium 另通过批量、CFR、风险和范围共 6 项。CFR 精确记录集合摘要未变，AviList 885、IOC 891。单次 1000 行本地检索 680 ms，含并发单查和界面 1097 ms，非性能承诺。
- Impeccable 按项目技能文件手动执行单人 critique、clarify、distill。等范围依据折叠，警示只保留范围差异本身。390×844 截图检查了大嘴乌鸦与反向小嘴乌鸦，发现候选会挤走当前记录，补了当前物种标题。最终标题改动后重跑 tests/partitions.spec.ts。截图保留在临时工作区，未提交。
- 未做真机、Firefox、全部业务套件或远程 CI。测试过程中见浏览器默认图标请求 404。范围表约 181 KB，打入应用和检索 Worker，预缓存从约 1067 KiB 增到约 1423 KiB，Vite 对大块脚本提示警告。后续应评估拆出共享静态表及真机冷启动。完整视觉专项仍按 DESIGN.md 排期。
