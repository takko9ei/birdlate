# BirdLate Greenfield · 发布回归

## 首段 · 根路径和历史夹具

基线 614f419，测试入口迁移至 2826a80。应用与数据契约相同。Cloud Chromium 生产根路径首批 10/10，范围、偏好、独立旧构建迁移等后段 9 通过、1 跳过（公开测试未挂载本机私有旧版）。扩大到 49 项时，按短窗预算停止：16 通过，CFR 双名录对照超时，2 项中断，1 跳过，29 未运行。CFR 单独复跑通过，885 条 AviList 与 891 条 IOC 的原摘要匹配。R26→候选同源交接通过，实际替换模块入口并断网重开，保留已装包、IOC 偏好、收藏和历史。未把分段或中断的结果记作一次全绿。

类型检查通过，Vitest 19/19，pytest 21/21。独立的合成名称构建在 Chromium 根路径通过导入、替换、删除、断网和严格模式。合成信任摘要与公开产物相互隔离。历史证据保留在下方。

# BirdLate 0.12 · 现场查名与可访问性

2026-12-31 UTC。详见 [F01–10、T01–14 验收及截图](ACCEPTANCE12.md)。集成 #9 7bf7bd7 与 main 6b05c5d，两者均保留在历史中。数据口径不变。使用同一生产预览入口，未发布。

- npm run build 成功，静态文件 51,855,327 B，预缓存 11 项 641.08 KiB。npm test 16/16，.venv/bin/python -m pytest tests -q 10/10。
- 设置 LEGACY_DIST 和 PERSONAL_DIST 分别指向 0.4 和 0.6 原始静态构建。npm run e2e -- --project chromium --project webkit --workers 2 合计 52/52，另在同一构建运行 tests/field-list.spec.ts --project chromium --project webkit --workers 1 通过 2/2。合计 54/54。首轮 access 测试两引擎失败及修正记录见验收表。修正后单独与完整套件中的 access 均通过，三处 axe 扫描无选定规则违规。没有托管 CI、Firefox 或真机结论。
- 双并发且部分与补测重叠。40 次精确查询 P95 Chromium 68.8 ms、WebKit 421 ms，WebKit 超过目标。1,000 行不同精确名 Worker 542 / 1,036 ms，含并行单查及界面 1,245 / 1,834 ms。独立冷启动数据仍以 0.11 为准。

# BirdLate 0.11 · 风险样例与 WebKit 隔离测量

2026-12-31 UTC，基线 #8 c5e9a05。见 [风险证据、复现与原始性能记录](AUDIT11.md)。原有两套名录、包与范围映射不变。三名法和杂交提示仅用于人工核对。

- npm run build 通过，静态构建 51,848,807 B，Workbox 11 项 634.71 KiB。npm test 16/16，.venv/bin/python -m pytest tests -q 10/10。cfr.py 与 risk.py 对锁定 XML 原件重放 --check 均通过。
- 按 README 指定 0.4 与 0.6 静态构建，npm run e2e -- --project chromium --project webkit --workers 2 共 50/50，包含风险台账、真实离线升级、回退、双标签、丢包与用户记录。并发套件内 Chromium / WebKit 40 次精确查询 P95 为 191.9 / 157 ms，1,000 行 Worker 检索 469 / 1,574 ms，含并发单查及界面为 702 / 2,100 ms。部分时间与单元测试重叠。
- WebKit 隔离负载 1,000 次输入至结果帧 P95 为 47 ms。完整进程冷启动至确认离线就绪 P95 为 2,332 ms，超目标。未采用无明显收益的并行自检。尚缺 Firefox、真机、内存峰值、CI 及独立专家复核。后续优先进一步分解进程启动与存储自检，补充独立地区缺名与拆并事件。

# BirdLate 0.10 · 离线恢复与独立名称核验

基于 #7 03803c6。见 [外部证据、差异与复现步骤](AUDIT10.md)。2026-12-30 至 31 UTC，云端 Linux 双 CPU 配额。npm run build 通过，静态文件 51,848,308 B，Workbox 11 项 634.22 KiB。dual-2 与 dual-3 数据不变。应用壳不负责写入包或个人记录。

- npm test 15 项、.venv/bin/python -m pytest tests -q 10 项通过。锁定原始 XML 后 python tools/data/cfr.py /tmp --check 通过。
- 按 README 设置 0.4 的 LEGACY_DIST 和 0.6 的 PERSONAL_DIST。生产预览 npm run e2e -- --project chromium --project webkit --workers 2 跑已有套件及壳回归 44/44。新增 tests/cfr.spec.ts 另以同构建两引擎单 worker 跑 4/4。总计 48/48，含断网重开、缺缓存、消息丢失、重试、跨标签、安装中断、坏包回退、升级及收藏。部分套件同时运行。未验证 Firefox、真机或 CI。
- 40 次混合精确查询 P95，Chromium 76.6 ms、WebKit 546 ms。1,000 行检索 561 / 2,105 ms，含并发单查及界面 853 / 3,065 ms。WebKit 超目标，不能推断手机性能。下一步在隔离负载复测，优先补有独立证据的真实风险案例。
- 最终 npm run e2e -- tests/global.spec.ts -g "corrupt block" --project webkit --workers 2 --repeat-each 6 全部通过，含恢复后断网刷新。未增加原 60 秒断言上限。中间版本 1/6 超时，原因与证据边界见 AUDIT10.md。

# BirdLate 0.9 · 范围证据

基于 #6 d54237f。单条高级核对操作见 README，五组关系、来源和独立样例见 SCOPE.md。复核时运行 .venv/bin/python tools/data/review.py /tmp，原件字段与外部页面核对通过。提交只含核准提取物、事实与定位信息。独立核验按四条英文名与学名、一个外部拆分断言计 5 条，风险 1 条，不计合成、同源或派生的相关断言。离正式目标还差 495 条，其中至少再补 99 条风险场景。

- npm run build、npm test 15 项、.venv/bin/python -m pytest tests -q 10 项通过。静态文件 51,847,005 B，Workbox 11 项 632.99 KiB。dual-2/3 两包不变，跨表审校与应用壳版本绑定。原始数据许可沿用 SOURCES.md。
- 使用 0.4 和 0.6 真实 dist，按 README 设置 LEGACY_DIST、PERSONAL_DIST，执行 npm run e2e -- --project chromium --project webkit --workers 2。两引擎的 40 次查询抽样 P95 分别为 108.6 和 215 ms，未达到 100 ms 目标。千行 Worker 单次分别 631 和 324 ms。均为共享 Linux 云环境。
- 完整回归进行中另补候选原记录折叠详情和候选地区换行。在隔离目录从提交 1a6bd39 干净导出，复用同版本依赖、npm run build，以 4199 端口运行最终生产产物。tests/scope.spec.ts 与 tests/ioc.spec.ts 两引擎共 6/6 通过，包括手动展开 House Swift、严格留空、候选和地区限制。docs/scope-390.png 来自 WebKit，scope-1280.png 来自 Chromium。其余截图来自同期回归。
- WebKit 并发运行 tests/global.spec.ts 的坏块重开用例，数据恢复后离线就绪断言 60 秒超时。最终构建单独重跑 1/1 通过，未定位偶发原因。Firefox 在 browserContext.newPage 阶段崩溃，首例未进入应用，余 20 例停止。独立空白页与软件渲染复现，日志显示子进程 signal 11。未验证 Firefox、真实设备、外部专家复核或 GitHub Actions，不启用可能收费的自动触发。
- 首轮 Chromium 与 WebKit 合计 41/42，唯一失败为上述 WebKit 恢复超时。未将单项重跑记作整套通过。

# BirdLate 0.8 · 可携带数据包与更新

基于 #5 的 42178ad。生产构建 npm run build 成功，Rollup 提示移除 Zod 部分注释。完整静态目录 51,838,800 B，含供手动导入的两份文件。首装只加载原 45 块，应用预缓存 11 项 624.97 KiB。未增加科学数据或改变原授权。详见 PACKS.md、SOURCES.md 及 import-390.png、import-1280.png。

- dual-2.birdlate 17,060,581 B，SHA-256 0b64ec8d527c3755d0f4194c03ce6ffad243fb17c2b5a5fefdc1602556be076f
- dual-3.birdlate 17,060,272 B，SHA-256 7bac2ad638026d59bec87628df0bedfaf3411040a30ca74c72ce0b9fa216ab4c
- .venv/bin/python -m pytest tests -q 7 通过。两次打包字节相同，逐块核对摘要、清单和新旧全部记录。npm test 12 通过。
- LEGACY_DIST、PERSONAL_DIST 使用真实 0.4 和 0.6 恢复包的 dist，设置方法见 README。Linux 云环境使用 Chromium 与 Playwright WebKit。执行 npm run e2e -- tests/portable.spec.ts tests/pack.spec.ts tests/batch.spec.ts tests/personal.spec.ts tests/upgrade.spec.ts tests/flow.spec.ts --project chromium --project webkit --workers 2。
- T09 覆盖坏包头、不兼容清单、末块损坏、预览空间不足、断网、双标签写入、旧包回退和取消。T10 用隔离上下文模拟拒绝持久化、移除鸟名 IndexedDB，保留离线应用与原收藏，从本地包恢复后按原文查询。JSON 备份恢复另测。T13 覆盖默认关闭、显式开启、关闭后重开和单条检索网络记录。仅测试本地同源静态清单，不包含公网服务。未模拟真实设备磁盘耗尽。
- 1,000 个不同 IOC 学名用 0.8 客户端和默认 dual-2 包并发单查，单次 Chromium Worker 797 ms、含操作 1,224 ms，WebKit 1,333 / 1,849 ms。另设 BATCH_PORTABLE=1 跑 tests/batch.spec.ts --workers 1，离线导入 dual-3 后双引擎 2/2 通过。Chromium Worker 617 ms、含操作 943 ms，WebKit 363 / 1,224 ms。运行负载不同，不据此判断两版性能优劣。离线重开 Chromium 1,395 / 1,514 ms，WebKit 2,129 / 5,151 ms。共享机器并发负载下的单次观测不代表设备 P95，尚未达到可声明性能验收的条件。
- 此版清单可独立发布已核准的两个数据版本，不支持未经内置目录核准的未来版本。保留旧壳缓存。未跑 Firefox、真机或全部科学测试。仅检查手动 CI 的 YAML 和本地命令，未在 GitHub 执行或发布。

- 首轮组合 25/26。Chromium 鸟名库移除用例因提示文字和按钮同时包含“联网重试”而定位失败。限定 button 后独立重跑 tests/portable.spec.ts -g "evicted pack" 两个引擎 2/2 通过。升级场景标题沿用 0.7，实际指向本轮 0.8 dist。

# BirdLate 0.7 · 应用接管与批量查名

基于 f595a8e，未改数据和许可。npm run build 通过，Zod 注释有 Rollup 警告。静态文件共 17,663,296 B，11 项预缓存 580.51 KiB。npm test 12 通过，.venv/bin/python -m pytest tests -q 6 通过。

复现旧问题时，在 0.4 安装 0.6 后去掉上轮固定等待，Chromium 4 次有 3 次仍加载 index-CxgNqTl_.js，页面和脚本来自旧 SW，active 为 activated，waiting 为 installed。成功一次加载 index-DeZHy7JL.js，waiting 不存在。新控制器等待旧客户端退出时，快速新导航可能继续占用旧控制器。修复协议见 PACKS.md。

使用真实 0.4 与 0.6 恢复包 dist。修复壳后、加入批量前，Chromium 保留另一旧标签，控制器更换即重开 3/3，安装完成即关闭重开 3/3，均验证旧输入、切包、待复核及离线回退。最终构建使用 README 中的路径变量，生产入口测试如下。

- npm run e2e -- tests/upgrade.spec.ts --project chromium --project webkit --workers 2 通过 4/4。包括 0.6 收藏、切换应用后断网关闭重开、原记录重查。
- EARLY_CLOSE=1 npm run e2e -- tests/upgrade.spec.ts -g '0.4 real' --project chromium --project webkit --workers 1 早关路径 2/2。两个时序均无固定等待。
- npm run e2e -- tests/batch.spec.ts tests/personal.spec.ts --project chromium --project webkit --workers 2 通过 6/6。断网校正、手选、撤销、重复和空行、异常筛选、单条并行、个人备份恢复。截图见 batch-1280.png 和 batch-390.png。

云端 Linux 并发测试，各取 IOC 十个物种块的前 100 个不同学名，同页已查六行，断网单次。Chromium 1280 Worker 1191 ms，含同时操作单查到观察首屏 1934 ms。WebKit 390 分别为 289 和 517 ms。Chromium 逐行核对全部 TSV 学名、顺序和六行夹具，WebKit 未核剪贴板。以上是单次观测，未测 P95、峰值内存、真机、Firefox、全量回归、旧缓存回收和所有异常中断时序。批量限单名录精确检索，未做跨版拆分和 CSV。

# BirdLate 0.6 · 个人记录

基于 da702ab，沿用 dual-2 和原授权，未新增数据。生产静态文件合计 17,655,005 B，预缓存 11 项 573.18 KiB。README 说明合并规则。docs/personal-390.png、personal-1280.png 及首页截图来自云端 Chromium。

- npm run build 完成，Rollup 移除 Zod 注释时有警告。npm test 10 通过，.venv/bin/python -m pytest tests -q 6 通过。
- 在 README 的 Playwright 环境中用 0.4 真实 dist 设置 LEGACY_DIST，运行 npm run e2e -- tests/personal.spec.ts tests/upgrade.spec.ts tests/flow.spec.ts --project chromium --project webkit --workers 2。390 和 1280 离线刷新、JSON 下载、拒绝损坏和未知版本、合并去重、删除后覆盖恢复、原输入重查以及原野外查名通过。开关由数据库异步回显，首轮立即断言偶发失败，已改为点击后等待实际选中状态再核对导出字段。野外用例关闭再新开离线页面，各一次重开到就绪 Chromium 1599 / 1762 ms，WebKit 1216 / 1620 ms。并发云端采样，不代表设备 P95。
- 升级场景从 0.4 首次安装进入 0.6，先在 dual-1 收藏，再升级 dual-2 验证待复核及无重查入口，离线回退 dual-1 后验证快照。两包分类内容相同，不涉及真实拆并。
- 未跑全套端到端、Firefox、真机或 CI。未覆盖用户库并发压力、完全缺包、超大备份和独立科学复核。暂无批量、逐条跨版迁移。

- 原并发套件 9/10。Chromium 切换应用壳后等收藏按钮超时，单跑又遇到页脚不存在。关闭旧客户端后给等待中的 Service Worker 留出 1.5 秒，并明确等待按钮可用，单独跑 tests/upgrade.spec.ts --workers 1 双引擎 2/2。即时重开仍有风险，尚未定位根因。

# BirdLate 0.5 · 2026-12-30

基于 0.4 的 1ca3e07，私有依赖分支 feat/offline-pack。完整静态产物 17,556,215 B，数据 17,051,142 B 共 45 块，dual-2 与 dual-1 的两套名录和版内原始 ID 相同，见 SOURCES.md。协议见 PACKS.md。截图来自 Chromium 视口，不是实机。

## 验收范围

- Python pytest 6 项，包括所有源名的索引成员资格、分块完整性、命名空间与路由边界。Vitest 7 项，含候选歧义和严格范围。TypeScript 严格检查和生产构建在云端执行。
- 使用本地 HTTP 服务器先提供 0.4 的已保存 dist，首次离线准备后切换至 0.5，显式检查 SW 更新、关闭旧页面让新壳接管，在新页面保留 IOC 和旧包。点击安装更新，浏览器断网后回退 dual-1，并重开查询 ルリビタキ。原件来自 0.4 恢复包，复现方法见 README。
- 验证首次坏块拒绝、直接刷新重试、取消、下载时刷新、部分写入时断网重载、旧包继续查名、重装切换与回退、活动副本损坏后完整校验恢复。测试在独立浏览器上下文中运行。最初用 page.route 拦截已受 SW 控制的 WebKit 更新请求时实际返回完好数据，断言未通过。改用临时本地服务器向第七个请求发送坏块，检查请求数和指针，两个引擎均通过。
- Firefox 仍受云端环境限制。未验证物理断电、iPhone 飞行模式、主屏幕独立存储、Windows 实机、浏览器空间耗尽或系统回收。没有上传到外部托管，未设置 GitHub Actions。用户库未添加收藏历史或恢复能力。应用包目录仍随构建固定，不能将本次验证外推为任意历史名录、任意外部数据文件的兼容性证明。

## 性能

Debian 13 云端、localhost、Playwright headless。首开从导航开始至可见离线就绪标志，断网关页后同浏览器上下文重开。查询通过输入事件到英文结果出现后的下一帧计时，按英文、学名、假名、学名四词循环 10 次。测的是热词混合，不是全库随机查询。启动每格一次，未做目标机型的 30 次冷启动、1,000 次独立查询或峰值内存验收。

|最终串行运行，390 px|首开 ms|断网关页重开 ms|查询中位数 ms|查询 P95 ms|
|---|---:|---:|---:|---:|
|Chromium 156|6917|1376|33.8|69.3|
|WebKit 2413|4338|731|74|146|

优化点是用 45 个二进制块替代 27974 行单独写入，4 路并发下载、按范围选块、8 块内存缓存与 64 个近期精确命中。0.4 串行 P95 曾为 Chromium 49.6、WebKit 160 ms。本次 WebKit 较低但仍未达 100 ms，Chromium 较高。冷启未做同负载对照，不能据此推算真机提升幅度。并发回归时 1280 px 首开 Chromium 14425 ms、WebKit 13453 ms，断网重开分别 3969、4559 ms。

分组复测后 Chromium、WebKit 各 13 项通过，包含两个标签同时请求安装时旧包可查、第二个写入者同步结果且原副本仍被保留，以及移除缓存图标后拒绝显示离线就绪。干净克隆 npm ci 后构建，静态目录逐文件一致。以下是历史记录。

# BirdLate 0.4 · 2026-12-30

分支 feat/ioc-names 依赖 PR #1 的 129c7b1。两套名录独立检索，AviList 仍默认。切换至 IOC 可使用有归档来源的中日文。原 zh-CN 偏好迁移到中性 zh，未把 GBIF zho 误作地区标签。独立范围映射只有一组，证据及覆盖见 SOURCES.md。

生产构建 17,531,365 B，双名录 45 个分块 17,051,142 B。干净克隆复核两份原件摘要、字段与 AviList 决定，重提取的两个 JSON 均无差异，重建数据与生产包逐块一致。两个源文件不随包分发。pytest 5 项通过，覆盖所有种级原名的精确索引成员、源表计数和指定物种。Vitest 7 项通过，包括范围方向、基数、同名未知关系。仅两个入口场景与一组范围关系经本轮逐项核对，未完成人工全表审校。


|引擎|宽度 px|首开至就绪 ms|同上下文断网关页重开 ms|
|---|---:|---:|---:|
|Chromium 156|390|15277|1811|
|Chromium 156|1280|16437|2070|
|WebKit 2413|390|22930|2672|
|WebKit 2413|1280|22809|3050|

每格仅一次。2 核配额并发安装和测试时，AviList 离线 40 次混合精确查询（英文、学名、假名、学名循环，输入事件到英文结果后的下一帧）P95 为 Chromium 156.8 ms、WebKit 1228 ms。均高于目标。并发结果不可作为独占设备或手机的性能结论。未测 30 次冷启动、1000 次查询、峰值内存、两标签并写、清库恢复、数据回退。坏块测试仍须等待壳激活，再联网刷新。

单进程串行重跑同一延迟测试，Chromium 中位数 33.3 ms、P95 49.6 ms，WebKit 中位数 86 ms、P95 160 ms。WebKit 仍高于 100 ms 目标。自动化入口回归原有 14 项、IOC 新增 4 项最终全部通过，按引擎各 9 项。以下为旧版历史记录。

# BirdLate 0.3 · 2026-12-30

AviList v2026 种级全部 11,172 行。19 个 JSON 分块共 5,395,497 B，静态文件合计 5,868,688 B。英文和学名原文均有 11,172 条，地区名独立审校仍为零。分类源、处理与边界见 SOURCES.md。新包数据库按内容摘要隔离。未实现自动从旧版本回退或释放旧库，0.2 用户离线出行前须联网完成 0.3 准备并重开自检。

pytest 4、Vitest 6 通过。Python 逐条检查 22,344 个名称的索引成员资格，非独立科学审校。Playwright 在 Debian 13 localhost 上运行，测试文件分组启动，计入针对性重跑后 Chromium 与 WebKit 各 7 项通过。原查名、复制、放大、组合与 IME 回归外，新增离线末行检索、单字母候选首两页共 80 条去重、坏块拒绝及联网恢复。浏览器剪贴板内容仅验证 Chromium。截图为本版 Chromium 视口。

|引擎|宽度 px|首开至就绪 ms|同上下文断网关页重开 ms|
|---|---:|---:|---:|
|Chromium 156|390|4549|1581|
|Chromium 156|1280|2764|698|
|WebKit 2413|390|2861|1348|
|WebKit 2413|1280|3513|569|

每组启动仅一次，含自动化调度。另在离线重载后按英文、学名、假名、学名四项循环 10 次，从 DOM 输入事件至英文结果匹配后的下一帧，40 次中位数与 P95 分别为 Chromium 45.6 / 98.5 ms、WebKit 90 / 186 ms。WebKit 超过 100 ms 目标。测试有并发负载与热缓存，未覆盖正式 1,000 次混合查询、30 次冷启、峰值内存或目标真机。

首次并发测试中，WebKit 在 5 秒时包只加载 30%，IME 测试改用与其他冷启动一致的 30 秒等待。Chromium 在坏块失败后立即刷新一次，查名恢复但离线状态未就绪。恢复回归现明确等独立 Service Worker 激活再刷新，未证明中途抢先刷新一定能就绪。遇此情况保持联网，待应用安装后再自检，离线未就绪时不要依赖断网启动。未验证断电、空间不足、双写竞争、Firefox 或 iPhone 主屏幕。下文保留早期运行说明。

# BirdLate 0.2 · 2026-12-30

在 0.1 的 a0f0697 基础上继续。生产包共 550552 B，数据仍为 81477 B。pytest 2、Vitest 6、Chromium 5、WebKit 5 通过。390 / 1280 走原有查名、放大、离线关页重开，360 / 1280 测组合增改删、日文上移、输入限制、严格留空、模拟持久化被拒、断网重载及仅输出学名。另有合成 composition 事件和延后发送 Worker 请求的回归。剪贴板内容校验和四张截图来自 Chromium。未使用真实系统输入法。

生产入口 localhost，Debian 13，Playwright。两组并发，同一浏览器上下文，导航开始至就绪标志可见。各一次，毫秒，含测试调度。

|引擎|宽度|首次|断网关页重开|
|---|---:|---:|---:|
|Chromium 156|390|1318|1163|
|Chromium 156|1280|2484|1737|
|WebKit 2413|390|1753|1617|
|WebKit 2413|1280|1804|1041|

不作为 P95 或手机性能结论。WebKit 在临时目录使用 Debian trixie 的 GTK4、GLES2、Harfbuzz ICU 等共享库，链接到 MiniBrowser 的 lib，因系统查库不识别局部路径跳过宿主依赖预检。实际运行引擎通过。Firefox 1589 将 HOME 指向可写目录后仍在 newPage 前后崩溃，日志含 /proc/self/uid_map EROFS 和子进程 signal 11，未验收。iOS、Windows、Android、macOS、iPad 真机及辅助功能未测。无新增科学覆盖。下方仅为 0.1 历史记录。

# 2026-12-30 云端检查


最终运行从导航前到可见就绪标志，390 首开 1491 ms，断网重开 1182 ms。1280 首开 1471 ms，断网重开 762 ms。每项仅一次，含 Playwright 调度，不推断 P95。未测内存、1,000 查询、30 冷启动、真实粘贴耗时或 200% 读屏。

Firefox 初始 profile 不可用，改为可写 HOME 后 browserContext.newPage Target crashed。WebKit 缺 GTK4、Graphene、HarfBuzz ICU、Manette、Hyphen、GLESv2。两者未验收。iPhone Safari、主屏幕、Windows、Android、iPad、Mac 未实测。未做正式科学审校，样例不可外推。

## 第二段 · 双向交接、试查回归和核对

以 13565c5 稳定树对应的 R26 静态归档开始，同一来源、同一浏览器上下文往返两份应用壳。旧壳写入原记录，新壳离线接管并写入新增记录，再恢复旧壳。Chromium 与 WebKit 均确认模块地址切换、原数据包代号不变、IOC 偏好及两次写入的收藏与历史可读。数据包的损坏拒绝和回退另外在包升级用例验证。

试查曾随机选中可精确命中、但必须核对分类范围的 Apus affinis。候选现在用正式结果的范围判据筛选示例，并按目标名录区分缓存。固定种子复现该区间，验证示例都能展开，且直接输入仍保留科学未决和参考记录。Chromium、WebKit 的修复构建根路径 4/4。

实际 0.4、0.6 和 dual-4 旧构建参与公开升级测试。原版工作簿和本机的旧私有构建仅在隔离上下文各测试两引擎，共 4/4。合成文件的实际替换、断网及移除以隔离信任摘要补测，两引擎各一次。发布构建只含正式信任摘要。根路径与 Pages 本地浏览器结果与 Pages CI 的构建、Vitest 和部署检查独立。

修复前公开矩阵按去重用例计。沿用相同产物的已完成用例，CFR 单独补跑，查询就绪定位修正后重跑。中止时尚未完成的用例列在「待跑」，文件权限测试不计为普通公开套件通过。

| 入口与引擎 | 通过 | 失败 | 夹具跳过 | 待跑 |
|---|---:|---:|---:|---:|
| 根路径 Chromium | 47 | 0 | 2 | 0 |
| 根路径 WebKit | 38 | 0 | 1 | 10 |
| Pages Chromium | 36 | 1 | 1 | 11 |
| Pages WebKit | 28 | 0 | 1 | 20 |

Pages Chromium 的失败是「real session examples, palettes and field controls」，触发 Little Swift 的范围异常，修复后用固定种子验证。修复构建的定向用例根路径 4/4，Pages 6/6（含双向壳交接），旧 dual-4 安装、坏块保护及数据包回退另为 2/2。类型检查和修复后 Vitest 19/19 已通过。完整矩阵还需在修复后的构建执行；此时有 50 项。已完成的两引擎 CFR 判据在根路径与 Pages 一致。Firefox 两项在启动时因配置目录失败，调整本地临时目录后复跑安装用例，新页面创建崩溃，均未到达应用。未部署、未测真机和读屏。
