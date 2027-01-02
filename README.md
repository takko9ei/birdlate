# BirdLate · 多语种鸟名互译

> 本分支是尚未发布的 Greenfield 界面。线上仍是稳定版。新版交互见 [现行设计](DESIGN.md)，发布验收见 [开发计划](design/BRIEF.md)。

## 使用

- **查名**。手机查名框在底部，桌面在上方。输入或粘贴后自动检索，空态可点真实试查词。打开候选用方向键选择、回车确认，Esc 逐级返回。点结果中的完整名称复制该语种，点「复制整组」按当前顺序复制。放大模式可用左右方向键切换，点名称、「关闭」或按 Esc 返回。
- **设置**。点页头名录可切查询名录及目标名录。输入范围在「设置 → 输入与搜索范围」，增删或排序显示语言、应用或保存组合在「设置 → 显示语言与顺序」。中文地区、严格模式及 IOC 等范围补名在「来源、地区与匹配」。整组复制可使用制表符，批量始终用 TSV。
- **核对出处**。常规译名的逐行出处在「来源信息」。发生范围变化时，输入原名、目标参考记录及警告分开呈现。展开「来源和范围依据」查证。未决或非等范围记录不作确定译名。见 [范围审校](docs/SCOPES16.md)。
- **离线**。首次联网打开，在「设置 → 数据与离线」等到离线就绪，再断网关闭重开并试查。添加到手机主屏幕后，从图标单独打开并自检。版本、覆盖、校验与存储状态在「版本、覆盖与诊断」。安装、恢复及本机名称操作见下文。

新安装默认 AviList v2026。英文与学名来自 AviList，中文 10,917 种、日文 10,469 种由 IOC 15.1 经已核实等范围关系补名，中文未分地区。概念桥含 © 2025 Denis Lepage 的 CC BY-NC 4.0 材料，含桥构建仅限非商业使用。[版本、归因与复现](docs/CONCEPTS15.md)

## 本地构建

此前验收使用 Python 3.12.14、Node 24.22.3 和 Debian 13。依赖锁文件为 requirements.txt 与 package-lock.json。根路径使用 `npm run build`，GitHub Pages 项目路径使用 `npm run build:pages`。[发布与验证](docs/PAGES.md)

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

打开 `http://localhost:4173`。静态产物也可通过本地 HTTP 提供。手机需要可访问的 HTTPS 地址。浏览器、域名、端口和主屏幕入口均需单独验证，清理站点数据前请导出个人备份。

安装浏览器依赖后，可运行 `npm run e2e -- tests/overlays.spec.ts tests/field2.spec.ts --project chromium --project webkit` 定向检查新版查名和弹层，测试配置会启动 preview。使用系统 Chromium 时可加 `CHROME=/usr/bin/chromium`。全量套件还包含历史入口与升级场景。历轮证据与未验项见 [设计审计](docs/DESIGN-AUDIT.md) 和 [P0 验收记录](docs/ACCEPTANCE12.md)。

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

## 旧版升级测试

0.4 → 0.8 的端到端升级用例需要 0.4 的实际静态产物。可直接指定旧恢复包的 dist 或从 Git 历史重建。在独立临时目录运行，保留当前构建产物。

```sh
base=$(mktemp -d)
git archive 1ca3e07d5a60169acbb69de29266887cd2caca8d | tar -x -C "$base"
(cd "$base" && npm ci && npm run build)
LEGACY_DIST="$base/apps/web/dist" npm run e2e -- --project chromium --project webkit --workers 1
```

旧版构建缺失时，对应用例会明确跳过。测试在独立浏览器上下文写入合成损坏数据，本地 HTTP 测试服务器只监听 127.0.0.1。

新旧同源交接由 `tests/handoff.spec.ts` 验证。将 R26 稳定版 `13565c5` 和新 Pages 构建分别放到两个父目录的 `birdlate/` 下，设置 `STABLE_SITE`、`NEXT_SITE` 为对应父目录。两次切换都保留同一个浏览器上下文。安装旧应用、创建收藏与历史后换到新壳，再用新壳写入另一条记录并换回旧壳。每次确认模块入口变化、等待 Service Worker 接管并断网重开，核对原数据包代号、偏好、记录与查名。

测试 Pages 构建时可用 `BIRDLATE_TEST_URL` 指向实际的本地 `/birdlate/` 入口。在使用独立 HTTP 夹具的用例中，`SITE_DIR` 指向静态入口的父目录，`SITE_BASE=/birdlate/` 指定项目路径。合成名称来源只在独立的 `tests/sparse-vite.config.ts` 构建中受信，正常构建使用正式来源摘要。

完整 Git bundle 可用 `git clone birdlate.bundle restored` 恢复；增量 bundle 按随包说明从对应基线恢复。数据依据见 [来源台账](docs/SOURCES.md)。

## 收藏、历史与个人备份

选定候选或获得唯一确定结果后可点“收藏此鸟”。用「收藏」或「记录」直接打开，面板内切换收藏、历史或备份与恢复。关闭记录不会移除旧历史，清空历史保留收藏。默认开启历史，确定结果稳定约 450 ms 后记录，按时间倒序保留 100 条，同一名录版内 ID、原查询和包摘要再次命中会移到最前。收藏按名录版次和版内 ID 去重，保留首次保存时的快照，取消再收藏可替换。切包或缺包时仍能看原文，版本或 SHA-256 不符显示待复核，不能从记录重查。同包重查会恢复原设置并重新搜索，手选候选仍需重新选择。

更换浏览器、入口或清除站点数据之前，打开“备份与恢复”导出 JSON，妥善保存到设备之外。文件含原查询明文、名录和版本、匹配语言、名称、时间、收藏与历史、记录开关、输入输出顺序、严格模式、复制分隔和自定义组合。文件不含离线鸟名包，可重新安装。没有备份无法找回被清理的记录。

导入只选可信文件。schema 1，UTF-8，最多 32 MiB。摘要可检出意外损坏，无法证明来源。预览时不写库。默认合并保留本机偏好、记录开关和冲突记录，仅补入不同收藏、不同名组合及剩余历史空位。需要完整恢复设置时主动勾选覆盖并二次确认。若预览后本机数据改变，重新选择文件再操作。恢复事务只写 BirdLate-user，其他已打开页面请刷新后使用新偏好。个人记录整体读写，超大收藏尚未压测。

## 批量查名

点导航中的「批量」，沿用当前名录和单条查询的语言顺序、输入限制及严格模式。粘贴一列鸟名后点“查询鸟单”。每次最多 1,000 行，每行最多 180 个 UTF-16 单元，含首尾及内部空行。只用规范化精确匹配，未命中时可在单条入口局部搜索。重名不自动选择。异常筛选包含空行、缺名和未决记录。

“校正”只更改当前行的查询，保留原文。选择候选或校正均可撤销，保留最近 100 次操作。切换名录、改动语言和严格设置、切包或编辑整段原文会清除结果和撤销记录。批量仅保留在本页，不写历史。刷新前请复制。

TSV 无表头，始终复制全部行，依次为原文、各输出语言、状态、校正输入。未决字段留空，手选另标。反斜杠双写，单元格内制表符写成字面量 \t，可能被表格当作公式的前缀加单引号。浏览器拒绝剪贴板时可手动复制。

升级测试请提供 LEGACY_DIST 指向 0.4 静态构建，PERSONAL_DIST 指向 0.6 静态构建。任一路径缺失时仅跳过对应场景。EARLY_CLOSE=1 将 0.4 测试改为安装完成即关闭，不等待控制器更换。

## 离线安装、数据包更新及恢复

先用联网入口完成应用缓存。把构建产物 dist/data/dual-7.birdlate 保存在可离线访问的文件夹。在「设置 → 数据与离线」选择「导入本地包」，核对版号、差异、空间和待复核收藏，再点“确认导入”。用户库与离线包独立。数据包丢失但应用还能打开时，也能从这里恢复。应用缓存也丢失则先联网取得应用，个人库丢失要另行导入个人 JSON。

“检查数据更新”只读同源清单。自动检查默认关闭，在「数据与离线」切换，偏好包含在个人备份里。开启后本机包启动完成且浏览器报告在线时会检查，发现不同版本后在同一页核对预览。只有确认才下载安装。关闭不影响首装、手动联网操作和浏览器对应用壳的更新。此版只批准 dual-6 与 dual-7。dual-7 对同一批记录重分块，无新物种或语言。「恢复与回退」可完整校验、重新下载或确认回退到上一副本。收藏快照保留，必要时标记待复核。内置双语名称无需导入；如有权使用指定的 eBird 工作簿，可在「本机中日名称」中选择原版文件，本机离线处理。[本机来源与限制](docs/NAMES14.md)

从源码重新生成两版文件可运行 python tools/data/build.py 再运行 python tools/data/portable.py。npm run build 包含这两步及客户端构建。生成的 apps/web/catalog.json 仅供客户端构建，apps/web/public/data 下的文件会复制进 dist/data。清单可以在同源独立更换，格式、信任范围和限制详见 docs/PACKS.md。来源及改动见 apps/web/public/DATA-NOTICE.txt。

## 单条名录核对

点页头名录，将目标名录从「跟随输入」改为另一套。例如默认 AviList 下输入 Apus affinis，以 IOC 为目标。界面列出一对二候选，展开任一原记录都不会确认译名。输入 Tarsiger cyanurus 则能看到核准的 IOC 译名和概念依据。输入 House Wren 会显示 2024 年拆分的资料提示，未安装拆分前的历史名录。

中文地区选择只限制输出。目前没有独立地区表，选中国大陆、香港、台湾时中文行留缺。日常模式默认允许由等范围 IOC 补缺，严格模式关闭补名。核对时不保存跨表收藏或历史。高级核对选项限当前页面，批量沿用目标、地区和补缺设置。暂未实现任意来源排序或全球映射。

[证据与重放](docs/SCOPE.md)列出三组范围变化、两组等范围和验证边界。npm run build 会拒绝与审校规则不一致的前端台账。
