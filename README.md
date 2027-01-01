# BirdLate 0.17 · 多语种鸟名互译

> 当前分支为未发布的 Greenfield 重构；以下有历史稳定版入口和版本说明，不能当作新版的操作规范。新版设计及待办以 [现行设计](DESIGN.md) 与 [开发计划](design/BRIEF.md) 为准。发布前按最终真实界面刷新使用说明和验收入口。线上稳定版未变。

查名框的占位和试查项来自当前安装包。切换名录或输入语言会重新取样，当前标签页刷新时沿用同一随机种子。点语言名立即增减输出，点“显示”收起，顺序在“组合与顺序”里调整。版本、覆盖与本机名称管理在页底。

查到的名称若只覆盖目标物种的一部分，页面分开显示输入原名和范围更广的归属物种。多候选、交叠及待核项保留参考记录。展开“来源和范围依据”查看证据。批量的参考记录不写入等价译名列。见 [0.16 范围审校](docs/SCOPES16.md)。

新安装默认 AviList v2026，联网准备后可直接离线互查。英文与学名来自 AviList，中文 10,917 种、日文 10,469 种由 IOC 15.1 经已核概念补名。旧包请确认数据更新，无需另下名称文件。概念桥含 © 2025 Denis Lepage 的 CC BY-NC 4.0 材料，含桥构建仅限非商业使用。见[版本、归因与复现](docs/CONCEPTS15.md)。[本机导入](docs/NAMES14.md)保留为可选功能。

GitHub Pages 项目路径使用 `npm run build:pages`，根路径使用 `npm run build`。详见 [发布与验证](docs/PAGES.md)。

参阅 [0.12 P0 验收表、界面与实测限制](docs/ACCEPTANCE12.md)。页顶选择名录，输入后自动查名。方向键选择候选，回车确认，Esc 逐级返回。大字模式支持左右方向键切换，点名称或关闭返回。

见 [0.11 证据台账与 WebKit 测量](docs/AUDIT11.md)。在“搜索范围”中只保留学名，单条及批量查不到匹配时会提示疑似三名法或杂交组合。提示仅用于复核，不推定等级、亲本或等范围译名。

见 [0.10 离线自检和科学核验](docs/AUDIT10.md)。
页顶切换优先查询名录，切换后保留输入。中文未标地区，原有 zh-CN 开关改为通用中文，旧偏好会迁移。展开“组合与顺序”可应用中日、中日英、资料整理或保存自定义组合，按上移调整显示和复制顺序。“搜索范围”可独立限定输入，开启严格模式只输出所选名录原表字段，或选择制表符。上次的输出选择从 0.1 自动读取。根目录运行。已用 Python 3.12.14、Node 24.22.3 和 Debian 13。锁文件为 requirements.txt、package-lock.json。

```sh
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
npm ci
python -m pytest tests
npm test
npm run build
npm run preview
```

在 http://localhost:4173 打开。已有 dist 也可在该目录用 python -m http.server 4173 --bind 127.0.0.1 并用 localhost 访问。不要双击 HTML。手机需可达的私人 HTTPS 根路径，安装到主屏幕后请从图标另开检查。首次联网等待页底“离线就绪”，展开查看存储授权，断网关页再开，输入 かわびたき。清理站点数据会同时丢失偏好和离线包，联网重取。版本、域名和入口各自验证。未提供个人库恢复。

测试生产入口可执行 npx playwright install --with-deps 后 npm run e2e，自动启动 preview。使用本机 Chromium 时可执行 CHROME=/usr/bin/chromium npm run e2e -- --project chromium。见 docs 下八张截图和验收记录。

## 来源与构建

IOC 15.1（归档误标 15.2）由 IOU (2026) 经 GBIF 提供，https://doi.org/10.48580/d4g8 ，CC BY 4.0。提取种、科、中日英与学名，索引、并列展示。精确来源、许可、覆盖及范围关系见 docs/SOURCES.md。常规构建使用已锁定提取物，无需重下。复核可执行以下命令。若上游 ZIP 已变更，保留既有提取物并重新审核新版。

```sh
mkdir -p private
curl -fL https://hosted-datasets.gbif.org/datasets/ioc.zip -o private/ioc.zip
python tools/data/ioc.py private/ioc.zip
git diff -- tools/data/ioc.json
```

### AviList 分包

AviList Core Team. 2026. AviList: The Global Avian Checklist, v2026. https://doi.org/10.2173/avilist.v2026
[官方许可与下载](https://www.avilist.org/checklist/v2026/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · 2026-10-20 版，2026-12-30 取得短表。转换为子集 JSON 并建立检索索引。保留第一列序号作为该版内部 ID，不能跨版本对齐。原文件 URL、SHA-256、全表等级统计在 tools/data/avilist.json。复核提取可用以下命令，摘要不符会停止。

```sh
mkdir -p private
curl -fL https://www.avilist.org/wp-content/uploads/2026/10/AviList-v2026-20Oct2026-short-version.xlsx -o private/input.xlsx
python tools/data/extract.py private/input.xlsx
git diff -- tools/data/avilist.json
```

公共 AviList 包只提取种级英文和学名，各 11,172 种。中日名按同一审校规则补缺，中文未指定地区。

## 结构和后续

新安装下载 dual-6（20.76 MB，45 块）。可从已安装的 dual-2 至 dual-5 在页底手动更新或回退。请在更新前导出个人备份。

0.4 → 0.8 的端到端升级用例需要 0.4 的实际静态产物。可直接指定旧恢复包的 dist 或从 Git 历史重建。在独立临时目录运行，保持当前目录的 0.8 dist 不变。

```sh
base=$(mktemp -d)
git archive 1ca3e07d5a60169acbb69de29266887cd2caca8d | tar -x -C "$base"
(cd "$base" && npm ci && npm run build)
LEGACY_DIST="$base/apps/web/dist" npm run e2e -- --project chromium --project webkit --workers 1
```

若没有 LEGACY_DIST，Playwright 明确跳过两个引擎的旧版升级用例。测试只在独立上下文写入合成损坏数据，本地 HTTP 测试服务器仅监听 127.0.0.1。

更完整的跨表证据尚未交付。用 git clone birdlate.bundle restored 可恢复提交。详见 docs/SOURCES.md 和 docs/verification.md。

## 0.6 个人记录

选定候选或获得唯一确定结果后可点“收藏此鸟”。从页顶“收藏与历史”进入。关闭记录不会移除旧历史，清空历史保留收藏。默认开启历史，确定结果稳定约 450 ms 后记录，按时间倒序保留 100 条，同一名录版内 ID、原查询和包摘要再次命中会移到最前。收藏按名录版次和版内 ID 去重，保留首次保存时的快照，取消再收藏可替换。切包或缺包时仍能看原文，版本或 SHA-256 不符显示待复核，不能从记录重查。同包重查会恢复原设置并重新搜索，手选候选仍需重新选择。

更换浏览器、入口或清除站点数据之前，打开“备份与恢复”导出 JSON，妥善保存到设备之外。文件含原查询明文、名录和版本、匹配语言、名称、时间、收藏与历史、记录开关、输入输出顺序、严格模式、复制分隔和自定义组合。文件不含离线鸟名包，可重新安装。没有备份无法找回被清理的记录。

导入只选可信文件。schema 1，UTF-8，最多 32 MiB。摘要可检出意外损坏，无法证明来源。预览时不写库。默认合并保留本机偏好、记录开关和冲突记录，仅补入不同收藏、不同名组合及剩余历史空位。需要完整恢复设置时主动勾选覆盖并二次确认。若预览后本机数据改变，重新选择文件再操作。恢复事务只写 BirdLate-user，其他已打开页面请刷新后使用新偏好。个人记录整体读写，超大收藏尚未压测。

## 0.7 批量查名

从页顶展开“批量查名”，沿用当前名录和单条查询的语言顺序、输入限制及严格模式。粘贴一列鸟名后点“查询鸟单”。每次最多 1,000 行，每行最多 180 个 UTF-16 单元，含首尾及内部空行。只用规范化精确匹配，未命中时可在单条入口局部搜索。重名不自动选择。异常筛选包含空行、缺名和未决记录。

“校正”只更改当前行的查询，保留原文。选择候选或校正均可撤销，保留最近 100 次操作。切换名录、改动语言和严格设置、切包或编辑整段原文会清除结果和撤销记录。批量仅保留在本页，不写历史。刷新前请复制。

TSV 无表头，始终复制全部行，依次为原文、各输出语言、状态、校正输入。未决字段留空，手选另标。反斜杠双写，单元格内制表符写成字面量 \t，可能被表格当作公式的前缀加单引号。浏览器拒绝剪贴板时可手动复制。

升级测试请提供 LEGACY_DIST 指向 0.4 静态构建，PERSONAL_DIST 指向 0.6 静态构建。任一路径缺失时仅跳过对应场景。EARLY_CLOSE=1 将 0.4 测试改为安装完成即关闭，不等待控制器更换。

## 0.8 通过文件安装或独立检查数据更新

先用联网入口完成应用缓存。把构建产物 dist/data/dual-7.birdlate 保存在可离线访问的文件夹。展开页底“数据包”，选择“导入本地包”，核对版号、差异、空间和待复核收藏，再点“确认导入”。用户库与离线包独立。数据包丢失但应用还能打开时，也能从这里恢复。应用缓存也丢失则先联网取得应用，个人库丢失要另行导入个人 JSON。

“检查数据更新”只读同源清单。自动检查默认关闭，在页底切换，偏好包含在个人备份里。开启后本机包启动完成且浏览器报告在线时会检查，发现不同版本后展开数据包查看。只有确认才下载安装。关闭不影响首装、手动联网操作和浏览器对应用壳的更新。此版只批准 dual-6 与 dual-7。dual-7 对同一批记录重分块，无新物种或语言。可回退上一副本，收藏快照不自动迁移。

从源码重新生成两版文件可运行 python tools/data/build.py 再运行 python tools/data/portable.py。npm run build 包含这两步及客户端构建。生成的 apps/web/catalog.json 仅供客户端构建，apps/web/public/data 下的文件会复制进 dist/data。清单可以在同源独立更换，格式、信任范围和限制详见 docs/PACKS.md。来源及改动见 apps/web/public/DATA-NOTICE.txt。

## 0.9 单条名录核对

页顶选输入名录。展开“搜索范围”，把目标名录从“跟随输入”改成另一套。例如默认 AviList 下输入 Apus affinis，以 IOC 为目标。界面列出一对二候选，展开任一原记录都不会确认译名。输入 Tarsiger cyanurus 则能看到核准的 IOC 译名和概念依据。输入 House Wren 会显示 2024 年拆分的资料提示，未安装拆分前的历史名录。

中文地区选择只限制输出。目前没有独立地区表，选中国大陆、香港、台湾时中文行留缺。日常模式默认允许由等范围 IOC 补缺，严格模式关闭补名。核对时不保存跨表收藏或历史。高级核对选项限当前页面，批量沿用目标、地区和补缺设置。暂未实现任意来源排序或全球映射。

[证据与重放](docs/SCOPE.md)列出三组范围变化、两组等范围和验证边界。npm run build 会拒绝与审校规则不一致的前端台账。
