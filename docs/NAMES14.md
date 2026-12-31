# BirdLate 0.14 · 本机中日名称

## 使用入口

1. 在实际使用的浏览器或主屏幕入口打开 BirdLate。首次请联网准备公共数据。打开“导入中日名称”或页面下方“本机中日名称”。
2. 从 [Cornell 官方入口](https://cornell.box.com/s/fjp112mh25nlvbyr1p28r9ya7nriblls) 取得 2026-10-27 名称矩阵。请先阅读 [文件说明](https://ebird.freshdesk.com/en/support/solutions/articles/48000804865-bird-names-in-ebird) 和 [使用条款](https://www.birds.cornell.edu/home/terms-of-use/)。只有在有权使用时才导入。iPhone 请存入“文件”，回到同一入口选择原版 XLSX，不经 Numbers 另存。
3. 确认使用权及导入，等到显示已安装。选择 AviList，日常模式可直接查中日英和学名，逐行点出处看字段。严格模式仍可检索本地名，输出限原表。选具体中文地区不会用未标地区列补缺。出门前关网、关闭页面再重开验证。Safari 与主屏幕可能使用不同存储。
4. 可用同版原文件替换或两次确认移除。操作不修改公共包及个人库。收藏保留保存时名称，移除后标为待复核。个人备份只带设置、记录和快照，不包含整张表。备份可能含个人输入和名称，请勿公开。清除站点存储后需重新导入。含新标记的备份应用 0.14 或更新版恢复。

## 版次与许可

[官方 Extended 文件](https://www.avilist.org/wp-content/uploads/2026/10/AviList-v2026-20Oct2026-extended-version.xlsx) 依 AviList Core Team 2026 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提取 11,144 个种级序号、Cornell code 与 Avibase ID，不包含地区名称。原件、矩阵 SHA-256 见 [0.13](NAMES13.md)。python tools/data/bridge.py /path/to/extended.xlsx 从原件重建 packages/storage/bridge.json，核查唯一性、原始版内序号与短表一致性。[元数据第 1、3 页](https://www.avilist.org/wp-content/uploads/2026/11/AviList_v2026_metadata_20Oct.pdf) 要求 Clements 英文列只列种级相同概念，species code 另有例外说明，因此仍要求矩阵物种代码和概念 ID 均相等。[年报 97.7%](https://www.avilist.org/annual-avilist-update-v2026/) 未说明可重放的计算分母，不拿该比例推断逐种关系。

浏览器只接受核定的 47,358,164 字节工作簿。检索 Worker 先比对整文件 SHA-256，用 DecompressionStream 只读固定的 Sparse 和 sharedStrings 两段。不解析任意压缩包、不执行公式、不加载 Fleshed。匹配 species、species_code、bio_concept_code，提取 Chinese, Simple 和 Japanese，隔离文字异常项。依据 [0.13 的核查](NAMES13.md) 无第三方地区名再分发授权。未上传工作簿、私人索引或包含其内容的截图。只在用户主动点击链接时由浏览器打开外部站点。

本地库 BirdLate-local-Sparse-20261027 独立于个人库与公共数据包。只持久化已核记录及完整性摘要，单次 IndexedDB 写入替换。启动或更换后在 Worker 重建单一名称层的内存索引，按版内 ID 为 AviList 补充名称。不对每次输入全库扫描。仅支持这个固定版本，不支持任意 CSV。浏览器需支持 Worker、Web Crypto、IndexedDB、deflate-raw。实际 iPhone 峰值内存、文件提供器及清理机制未测。

## IOC 版次冲突

[GBIF 归档](https://doi.org/10.48580/d4g8) 的 metadata.yaml 标注 15.2，筛选 accepted species 得 11,250 条，科学名无重复。[官方 15.2 Master](https://worldbirdnames.org/master_ioc_list_v15.2.xlsx) 种级行 11,227 条。仅为诊断删除灭绝符号并规范空格，GBIF 独有 139 个学名，Master 独有 116 个，净差 23。差异包括命名变化，不能直接当作 23 个待删物种。

[Avibase Bibliographic Data 2025 v1](https://avibase.bsc-eoc.org/avibase_data_bibliographic_2025_v1.jsp)，© 2025 Denis Lepage，许可 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)。本地比较 IOC 15.1 分页，11,250 个种级学名按相同清理规则逐行与 GBIF 完全一致。此项只支持版次疑点，不能推断所有概念、亚种组成或地区名均同版。未把该 NC 工作簿或衍生对照表加入公共数据。[IOC 15.2 Comparison](https://www.worldbirdnames.org/IOC_15.2_vs_other_lists.xlsx) 对照的是 AviList 2025，未核分发权，不随包。下列命令使用自行取得的对应原件，文件摘要在脚本中锁定。

```sh
python tools/data/editions.py master.xlsx bibliographic.xlsx comparison.xlsx
python tools/data/review.py --check
python tools/data/coverage.py
```

先前白鹭在 IOC 15.2 与 AviList 2026 树链接有相同概念，但 IOC 15.1 的 ID 不同。已撤销该条公共补名，中文查询仍可作为来源记录，未把同学名作为等价证据。其余五组有 [两版树链接证据](SCOPE.md) 并核查 15.1 的概念键。既有版内 ID 为兼容收藏保留，IOC 仅代表现有 GBIF 快照。全球跨体系桥仍未解决。

## 可重放覆盖

矩阵实测 11,201 个 species 行。Extended 合格键 11,144 个，在 Sparse 按物种代码命中 11,144 个，其中 1 个概念 ID 不同，被排除。其余 11,143 个双键一致，中文非空 11,143 条、日文非空 10,557 条，隔离 1 条日文文字异常。独立使用 openpyxl 统计列 2、3、4、29、74，与浏览器读数交叉核对。未逐条验译。未将表中其他地区名作为替代。

|AviList v2026，分母 11,172|中文|日文|
|---|---:|---:|
|原表正式字段|0|0|
|公共可补，按已审 IOC 端点|5|5|
|选择文件并安装后本机 Sparse 收录|11,143|10,556|
|本机 Sparse 缺失|29|616|
|本机 Sparse 覆盖率|99.74%|94.49%|

同一物种可在多个来源出现，不把两类补名相加。可检索和可唯一命中也不等价。已知范围变化可能继续留空。公共数据详见 [按名录和语言计数](coverage14.json)，IOC 中文 11,208、日文 10,704，GBIF 未注明地区。GBIF 数据包沿用 dual-4 和 dual-5 的字节与客户端白名单，包头显示原构建系列 0.13.x。当前 0.14 仅更新壳、规则与本机独立名称层，不重写这两个已固定的包。新旧壳不能共享本地扩展功能。

## 测试入口

从仓库根目录运行。Pages 产物放在 CURRENT_SITE/birdlate/，通过 127.0.0.1:4189 提供该目录的上级目录。PUBLISHED_SITE/birdlate/ 放置此前线上 0.12 站点镜像，dual-2 SHA-256 为 e5c47090cc4be316ceac75e3f542cb8dffc0583caca99f9c01eae3edcba22a40。SPARSE_FILE 为自备原件，不能提交测试输出、跟踪记录或含本机数据的截图。

```sh
npm ci
npm run build:pages
npm test
.venv/bin/python -m pytest tests -q
PAGES_TEST=1 PUBLISHED_SITE=/tmp/old CURRENT_SITE=/tmp/current SPARSE_FILE=/private/matrix.xlsx npm run e2e -- tests/layer.spec.ts tests/sources.spec.ts tests/deployment.spec.ts --project chromium --project webkit --workers 2
```

与应用同源的 blob 读取只访问本机文件，WebKit 报告 3 次 GET，分别对应工作簿和两个区段。首次断言误将它们算作网络访问，核查协议后测试只豁免当前来源的本机 blob GET，仍拒绝其余请求。导入期间浏览器处于离线模式。未测真机、Firefox 或 GitHub CI。未部署或更改发布设置。

### 2026-12-31 UTC 云端结果

- npm run build:pages 通过，公共数据文件 SHA-256 与 0.13 一致。pytest 11/11、Vitest 18/18。原件版次检查与独立台账重放通过。
- Linux Chromium 1280 和 Playwright WebKit 390，生产 /birdlate/ 合计 8 项通过，2 项跳过（未设置 PRIVATE_SITE 的旧 Python 私有站点）。每引擎验证新安装及同源更新重开、已发布 dual-2 应用升级遇坏块后重试与离线回退、范围边界、实际工作簿导入。名称层测试包含未授权按钮禁用、断网导入、坏文件不覆盖、同版替换、关闭重开、中日输入、批量、严格留空、移除后收藏待复核。并发测试中从点确认到界面显示成功，Chromium 首次 9.09 秒，替换 7.06 秒，WebKit 3.91 秒与 4.57 秒。均为单次观测。
- 根路径生产构建另跑 Chromium 批量 2/2。1,000 个不同 IOC 学名本地检索 283 ms，含界面与并发单查 453 ms。属于单次测试，不外推到真实设备或本地扩展包。
- [手机入口](names-390.png) · [桌面入口](names-1280.png)。两张均为无私人数据的初次使用状态。实测页面滚动宽度等于视口宽度。未跑完整仓库套件，未在真实 iPhone、Windows 或远端 CI 验收。
