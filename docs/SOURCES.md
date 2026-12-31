## 0.12 Pages 构建的补名与引用

以此段及 [分发说明](../apps/web/public/DATA-NOTICE.txt) 为准。下方各历史版本的私人示例限制描述旧构建。Pages 与当前根路径构建从摘要锁定的 IOC 15.2 提取物读出 Phoenicurus_fuliginosus 的 jpn 和第一条 zho 原文，不推定地区或官方首选名。按 [审校台账](SCOPE.md) 对应 AviList 27919。仅日常显示补名，严格模式留空。Plumbeous Redstart 保留为单条检索别名，出处见 [Avibase 历史名称](https://avibase.bsc-eoc.org/species.jsp?avibaseid=1850B440B1436E49)。未分发其页面或名称表。原始数据授权不延伸到项目代码。

两套构建保持原有分块内容与索引摘要，更新了数据署名和包头白名单。旧版已安装内容仍可读。旧便携文件的头摘要不同，若导入被拒绝，请从当前构建取得相应版本文件。

> 0.9 更新见 [SCOPE.md](SCOPE.md)。以下来源台账保留 0.4 时的核查状态。

# BirdLate 0.4 数据台账 · 2026-12-30

## IOC World Bird List 15.2

International Ornithologists Union (IOU) (2026). IOC World Bird List. Checklist dataset https://doi.org/10.48580/d4g8 accessed via GBIF.org on 2026-12-30. 原版编辑 F. Gill, D. Donsker, P. Rasmussen，原版 DOI https://doi.org/10.14344/IOC.ML.15.2 。

- [GBIF 数据集 API](https://api.gbif.org/v1/dataset/c696e5ee-9088-4d11-bdae-ab88daffab78) 将端点指向 [ColDP ZIP](https://hosted-datasets.gbif.org/datasets/ioc.zip)，API 的 version 为空。实际压缩包 metadata.yaml 标为 15.2，issued 2026-12-27，license CC-BY，说明俗名来自多语言工作簿。GBIF [EML](https://api.gbif.org/v1/dataset/c696e5ee-9088-4d11-bdae-ab88daffab78/document) 的 intellectualRights 和 licensed 明确为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。仅据此使用这份 GBIF 数据集，未把授权推及其他文件。
- ZIP SHA-256 f7d75c5319f71c160fc2a90a1a52165a582b81aeef1e5de253c78c8c3bc1389e，EML SHA-256 b4e7466e6d5454e326390e8a4f34f078878ab4937402ea4ffc047d5f1a8e2429。上游会更新。已锁提取物 tools/data/ioc.json，可离线重建。
- 改动包括从 NameUsage.tsv 只取 accepted species，按 parentID 经属取科，保留原 ID 和学名，按 col:taxonID 关联 VernacularName.tsv 的 eng、jpn、zho，转换 JSON 并建立检索索引。保留原文字与顺序，无机器翻译、地区推断或简繁转换。未包含分布、作者、灭绝标志、亚种等。原 ID 以 IOC 15.2 限定，100000 + ordinal 只是该快照内部索引，不跨版关联。
- 英文与学名各 11250/11250，日文 10704，缺 546；中文 11208，缺 42。zho 共 21590 条，10382 种各有两个原文，826 种只有一个。未区分地区或偏好，并列项显示与复制以 ／ 分隔。四项交集 10704/11250（95.15%）。不代表大陆、日本本地名录的审核结果。〔〕内外拆出的片段仅用于查找和防止冲突时误判。无自动补位。
- 本版两个种级总数不能相加推断全球种数。用户切换时按原输入独立查名，未按同学名或语言推定等价。严格模式限当前表有据的原文，比较目标没有可复制的等价译名。
- 已核范围事件仅一组。AviList 短表 Decision summaries 记录 8，编号 2026-051，lump，确认 Apus nipalensis 并入 Apus affinis。与 IOC 15.2 原表 ID Apus_affinis、Apus_nipalensis 的两个 accepted species 对照，均较 AviList #6004 窄，反向一对二。该映射是版本间范围比较，不把 IOC 说成同一名录旧版。其他关系一律待核。未使用提案或第三方对照制作映射。

## AviList 与其他来源（0.3 历史台账，IOC 现采用上述 GBIF 快照）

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
