# BirdLate 0.4 · 私人预览

在页顶切换到 IOC 15.2，再输入 红胁蓝尾鸲、ルリビタキ 或 红尾水鸲。AviList 是默认名录，语言覆盖和范围独立，切换后保留输入。中文未标地区，原有 zh-CN 开关改为通用中文，旧偏好会迁移。展开“组合与顺序”可应用中日、中日英、资料整理或保存自定义组合，按上移调整显示和复制顺序。“搜索范围”可独立限定输入，开启严格模式只输出所选名录原表字段，或选择制表符。上次的输出选择从 0.1 自动读取。根目录运行。已用 Python 3.12.14、Node 24.22.3 和 Debian 13。锁文件为 requirements.txt、package-lock.json。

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

测试生产入口可执行 npx playwright install --with-deps 后 npm run e2e，自动启动 preview。使用本机 Chromium 时可执行 CHROME=/usr/bin/chromium npm run e2e -- --project chromium。见 docs 下六张截图和验收记录。

## 来源与构建

IOC 15.2 由 IOU (2026) 经 GBIF 提供，https://doi.org/10.48580/d4g8 ，CC BY 4.0。提取种、科、中日英与学名，索引、并列展示。精确来源、许可、覆盖及范围关系见 docs/SOURCES.md。常规构建使用已锁定提取物，无需重下。复核可执行以下命令。若上游 ZIP 已变更，保留既有提取物并重新审核新版。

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

原表 45 目、250 科、2379 属、11172 种、19852 亚种。封包仅含种，英文首选及学名各 11172，缺 0。中文大陆、日文各 1 个私人示例，待核 1，空缺各 11171。四项展示交集 1/11172，四项独立审校交集 0，无备用名。规格场景 B 的中日名称和旧名仅用于验证，不承诺年代或地区权威性，不公开分发此构建。未导入 eBird、日本及中文地区矩阵、Avibase，须另核文件、授权与映射。合成重名只存在于 core.test.ts。House Wren 仅会出现部分字符串候选，无历史对应关系。

## 结构和后续

tools/data 通过 openpyxl、Pydantic 与内存 SQLite 提取，标准库构建 45 个内容寻址分块，两个名录总计约 17 MB，meta.json 跟随应用。packages/storage 的独立 Worker 按 SHA-256 隔离 Dexie 数据库，按块校验大小、摘要和行数后幂等写入，最终事务检查表计数和首尾种、假名及局部查询，再提交验证记录。重开读取校验记录、总数及探针，不重算全库摘要。先查前两字符分桶的完整精确映射，无精确命中再取分语言单双字倒排交集，每批读取 48 条复核，每页显示 40 条，Worker 最多缓存 48 个索引记录，packages/core 按语言筛选、复核原词，精确重名和局部结果均须选择。另一库保存输入、输出、组合、严格模式和复制偏好。Service Worker 预缓存应用，检查当前脚本和缓存条目，数据另取。暂不支持分代更新与回退。

下一轮核实中日地区表的许可和分类映射，补复制降级、空间不足及清库恢复回归。随后真机验证。已支持两套独立名录内查名，跨表仅一组有证据的范围差异。M2 完整范围规则、收藏备份、批量等尚未实现。私有仓库 takko9ei/birdlate，未公开部署。用 git clone birdlate.bundle restored 可恢复提交。详见 docs/SOURCES.md 和 docs/verification.md。
