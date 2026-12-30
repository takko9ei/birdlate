# BirdLate 0.3 数据台账

AviList Core Team. 2026. AviList: The Global Avian Checklist, v2026. https://doi.org/10.2173/avilist.v2026

© 2026 AviList Core Team. 依 [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) 使用。[许可及引用原文](https://www.avilist.org/checklist/v2026/#how-to-cite) · [短表 XLSX](https://www.avilist.org/wp-content/uploads/2026/10/AviList-v2026-20Oct2026-short-version.xlsx)。2026-10-20 发布，2026-12-30 取得，原件 SHA-256 为 4c4dd5636c4f61f574c078102eef585a5b88da72334f95f20a5192a3642faf46。

提取工作表首列序号、科、学名、AviList 英文名，筛选物种级，保留全部 11,172 条，列名重命名，转换 JSON，生成规范化检索索引。署名与许可适用于原表内容。未获作者背书。再利用时保留署名、链接与改动说明。可复现提取见 README。tools/data/avilist.json 是纯原表节选。新旧版本之间不得以行号推定同一概念。

私人场景 B 另含红尾水鸲、カワビタキ、Plumbeous Redstart，未核地区表及旧名年代。仅供本地原型验证。严格模式仍允许这些入口检索，但结果只显示短表原文，缺名行不能复制或放大。该混合构建仅作私人恢复，不公开分发。真实地区清单授权、版本与概念映射待核。合成同名案例仅在测试目录。未收入任何其他外部名称库。

## 2026-12-30 核验与接入边界

已交叉核验官网和该 XLSX 的 Recommended citation 工作表，两者均列 CC BY 4.0。提取器要求原件摘要、工作表、字段、许可及种数匹配。主键为 (AviList v2026, #)，包只有一个发行版，行记录只存整数 #。规范化后本版本英文键和学名键分别有 11,172 个不同值。全表源行包括已灭绝物种，未按存活状态、分布或观测可能性过滤。未引入亚种、目、科、属作为查询对象。网页只显示科作为上级线索。没有其他名录的拆并证据。

以下只记录公开页面的信息。下载、引用说明和再分发授权分别核对。未确认整表再分发许可，均不纳入本仓及构建。后续若有个人授权，原件只放 private/，先审查文件条款、原始身份及范围，再单独构建本地包。

|来源|核查及决策|
|---|---|
|[eBird 地区名称](https://support.ebird.org/en/support/solutions/articles/48000804865-bird-names-in-ebird)|v2026，2026-10-27 的 5 表矩阵。ja 覆盖全球，zh_SIM 在中国范围外可能补 AviList 英文，zh 和 zh_HK 需分版。Sparse 与 Fleshed 意义不同，后者有补位。不可直接把整列当作正式名。|
|[eBird/Clements 2026](https://www.birds.cornell.edu/clementschecklist/download/)|独立文件可下载，分类与地区矩阵分开处理。未确认发行条款及相对 AviList 的独立分类差异，暂不计第二体系。|
|[IOC 15.2 Master List](https://www.worldbirdnames.org/new/ioc-lists/master-list-2/)|独立版本的第二体系候选。下载页有 XLSX，尚未核到该文件明确的再分发许可或逐种范围证据。|
|[日本鳥学会](https://ornithology.jp/checklist.html)|第 8 版掲載鳥類リスト Excel，2024-10-08 v1，另有勘误。地区范围和更正版本须保留。|
|[中国观鸟记录中心](https://www.birdreport.cn/index.html)|可查询记录，未核到授权批量分发的具名版本表。不从观察记录推定权威译名。|
