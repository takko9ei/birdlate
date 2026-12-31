# 0.15 · AviList v2026 的中日补名

新安装用内置 dual-6，旧包按原有确认机制升级，保留偏好与个人快照，支持回退。dual-7 仅重新分块。两个版本均不需要个人文件。日常模式以目标版正式名优先，已导入的本机表按原设置使用。严格模式不自动补名。并列中文未指定地区，不能据字形指定大陆、台湾或香港。

## 来源与许可

- [AviList Core Team 2026](https://doi.org/10.2173/avilist.v2026) 短表与 [Extended](https://www.avilist.org/wp-content/uploads/2026/10/AviList-v2026-20Oct2026-extended-version.xlsx) 按版内序号、级别和科学名复核。IOU [GBIF ColDP](https://doi.org/10.48580/d4g8) 提供 IOC 名称及分类。两者均为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，提取种级字段、索引和双向关联。
- 仅概念桥使用 © 2025 Denis Lepage [Avibase Bibliographic Data 2025 v1](https://avibase.bsc-eoc.org/avibase_data_bibliographic_2025_v1.jsp)，按 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 提取 IOC 15.1 的种级概念编号并对照 Extended。含桥包限非商业使用。原始各表保留各自许可。无 Cornell 名称矩阵再分发，未改变应用代码许可。
- 既有归档的 15.2 标签和历史快照、内部 ioc15.2: 标识保留兼容。当前显示实际 15.1。此文覆盖早期版次和覆盖说明。

## 身份与关系证据

独立核对记录来自上游任务。官方 [Master 15.1](https://worldbirdnames.org/master_ioc_list_v15.1.xlsx) SHA-256 e8522c4f421eef7bc55404caf43fbb8c73741d9353c446cc4acf367ca0b06df9 和 GBIF 比较，44 目、256 科、2396 属、11250 种、19774 亚种的序列、层级及父级相符。种及亚种作者、灭绝标记和种级英文一致。GBIF 少两个 parvclass 节点、1680 条亚种备注，种备注两处转义或引号差异。[多语 15.1](https://worldbirdnames.org/Multiling%20IOC%2015.1_d.xlsx) SHA-256 9311efc37dea484c4230e49fdb705a9ce4ac0f509d2a5f3d4bc6652d268d2d61 对照每语 11208 行集合相同（含空），各有 42 行仅官方表有名。只用 GBIF 实际授权记录。

本轮从已保存原件重跑。Avibase 工作簿 IOC 15.1 页与 GBIF accepted 属、种、亚种共 33420 行顺序和级别一致，学名只规范空白及灭绝标记。种序号 1 至 11250 连续。两侧仅种级且 ID 各自唯一，按相同 Avibase ID 取交集，不用拼写建边。遇缺失、重复、审校冲突即中止重建。2026-051 的 Apus affinis 在两版分别为 D209A90C 与 4D28A0CD，不建立等范围边。旧版小型审校表继续用于拆并和旧包。新包按已校验数据块加载对端和证据，不从用户输入生成关系。

[统计](coverage15.json)按不同种计。10959 对，占 AviList 11172 种的 98.09%，IOC 11250 种的 97.41%。AviList 英文和学名均 100%，中文 10917（97.72%，缺 255），日文和四语交集 10469（93.71%，日文缺 703）。AviList 其余 213 种中 4 种有拆并审校，209 种待核。统计是名称字段覆盖，重名仍需选择。未逐个独立审查所有概念。

## 重建

常规构建只需已锁定的 tools/data/concepts-nc.json（AviList 版内 ID、GBIF 版内 ID、概念编号）。取得对应原件后可在项目根目录重放。SHA-256 固定在脚本中，原件不入库。

~~~sh
python tools/data/concepts.py private/bib.xlsx private/extended.xlsx private/ioc.zip
python tools/data/coverage.py > docs/coverage15.json
npm run build:pages
~~~

## 本轮实测

云端 Linux，生产 /birdlate/ 子路径，使用同一环境保留的 0.14 构建作旧端。Chromium 与 Playwright WebKit 各通过三项。初装 dual-6、同源确认 dual-7、离线重开；旧 dual-4、坏块保持旧包、重试升级 dual-6、收藏待复核、断网重开与回退；默认 AviList 多科四语输入、批量、白鹭待核、Apus 拆并、漏词和严格缺名。第一轮将大山雀误设为唯一命中，实际有 Parus major 与 Parus cinereus 两候选，已改为验证不自动选择。独立 Python 12 项、Vitest 18 项通过。

Chromium 另通过 5 科随机回归的 20 行批量（Python Random(1501) 打乱桥表，按顺序取有双语名且科不同的前五项，仅作回归）。390×844 截图中鹊鸲的中日标题顶边为 526 和 627 CSS px，已核等范围可展开依据。根路径 Chromium 1000 行不同 IOC 学名本地检索单次 1122 ms，含并发单查与界面 1954 ms。云端结果不代替 P95。未验证 iPhone 真机、Windows、Firefox、正式线上升级与 CI。未跑私人 Python 生成包的两个可选用例。首次启动的浏览器 favicon.ico 请求仍有 404。

复跑升级时将两个父目录分别设为 PUBLISHED_SITE 和 CURRENT_SITE，各自含 birdlate/ 静态产物。当前目录另在 127.0.0.1:4189 提供相同路径。设置 PAGES_TEST=1 后执行 npx playwright test tests/sources.spec.ts tests/deployment.spec.ts --project chromium --project webkit。无需启用远端部署。

Chromium 另通过本机 Sparse 导入、替换、离线查名与移除后恢复 IOC 补名。根路径批量、范围、便携包、CFR、风险回归共九项最终通过。旧 CFR 测试预期 IOC 892 条，核对 0.12 留存的差异表与精确 ID 集合后，唯一减少的是 #1064 Willet。现有范围保护对两端同名不同范围保留待核，已增加空译名和状态断言。精确配对 AviList 885、IOC 891、并集 902。此数是 CFR 配对回归，不能当作等范围审校总量。
