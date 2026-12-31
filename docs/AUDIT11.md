# 0.11 风险核验与启动测量

## 证据

沿用 [0.10 核验口径](AUDIT10.md)。新增美国内政部 Fish and Wildlife Service，50 CFR §17.11，GovInfo [1998-10-01](https://www.govinfo.gov/content/pkg/CFR-1998-title50-vol1/xml/CFR-1998-title50-vol1-sec17-11.xml) 和 [2025-10-01](https://www.govinfo.gov/content/pkg/CFR-2025-title50-vol2/xml/CFR-2025-title50-vol2-sec17-11.xml)。依据 17 USC §105，仅摘录美国联邦法规中的名称事实与定位，保留原拼写，未分发外部网页、图鉴或工作簿。法律保护记录不能证明当代生物分类关系或保护现状。审校材料仅供测试。

```sh
mkdir -p /tmp/refs11
for y in 1998 2025
do
  v=1
  if [ "$y" = 2025 ]; then v=2; fi
  curl -fsSL "https://www.govinfo.gov/content/pkg/CFR-${y}-title50-vol${v}/xml/CFR-${y}-title50-vol${v}-sec17-11.xml" -o "/tmp/refs11/esa${y}.xml"
done
python tools/data/risk.py /tmp/refs11 --check
npm run e2e -- tests/risk.spec.ts --project chromium --project webkit
```

两个 XML 摘要锁在 tools/data/risk.py。另按 AUDIT10.md 复核 §10.13 两个年版。省略 --check 可重建 tests/fixtures/risk.tsv。规则只访问外部原件与锁定的 CFR 摘录，不访问应用库、索引或查询结果。

- trinomial 与 hybrid 的 row 从 §17.11 整份 XML 第一个 ROW 起算，含表头。从 Birds 至 Reptiles 之间取原学名列，仅合并排版空白。2025 年版 80 行简单三名式，按完整原文合并成 77 条。不同地理保护单元重复引用同一名称只计一次。1998 年版另有 22 条不同原文，其中 8 条与新版末词相同，保守排除潜在改属、改名的重复记录，保留 14 条。不同亚种有各自独立列名，即使共享种名仍是不同的输入对象。杂交记录另有 2025 ROW 563，原表明确连接两个 Ara macao 亚种。
- 测试按这 92 条原文执行两表严格学名批量查询。当前包只收种级，每行均应保留原文、四列译名留空并标明疑似三名法或杂交，禁止截断、按亲本或按所属种代答。单条入口各抽一例。形态提示仅限明确只查学名且未命中时使用，无法鉴定输入合法性，也不建立亚种索引。
- collision 使用 §10.13 的 2025 Table 1 行号和 2018 EXTRACT/P 段号。选取 Northern Harrier、Gray Hawk、Mexican Jay、Gray Nightjar、Clapper Rail、White-winged Scoter、Northern Shrike、Sedge Wren。每组旧英文标签与新英文标签相同，指向同属下不同种加词，排除纯拼写、词尾或改属。逐组检查两个原学名在每套已装名录内各自精确返回自身并具有不同英文名，再从 AviList 严格核对 IOC。两个端点都要显示原记录、目标范围待核，禁止展示或复制确定译名。这里检验的是误认同名的风险，没有将法规名称解释成任何跨体系分类决定。
- 每个独立来源对象或事件计一次，换语言、方向、引擎、展示入口或合成测试均不加数。独立风险累计 104 条，包含 91 条三名式、1 条杂交、11 组历史同名冲突与 1 个 Willet 拆分。加 906 对去重吻合名称共 1,010 条断言。CFR 2025 对照仍是 1,105 对，其中 903 对至少在一个版本完全吻合，另 202 对仍待核，未把这些差异直接计为通过。风险偏重等级与美国名录，未达到全球代表性或独立专家复核。原五组关系未变，等范围仍限两项。IOC 官方比较表使用 AviList 2025，不能据此扩展 2026 映射。

## 断网性能

云端 Linux、2 CPU 配额、Playwright WebKit 27.2 无头模式、390 × 844 CSS px。dual-2，同一生产预览，单独执行测量。首次联网安装不计。npm run build 后开启 npm run preview，确认 localhost:4173 为当前产物，再依次运行 node tools/perf/cold.mjs 和 node tools/perf/profile.mjs。详见 [原始时间样本](perf11)，单位毫秒。P95 取排序第 ceil(0.95 × n) 项。WebKit 进程与设备 Safari 有差异，未测内存峰值。

cold.json 的 30 行依次为启动持久配置浏览器至发起导航前、导航至收到本地自检通过的 Worker ready、启动浏览器至自动化观察到页面离线就绪。首次安装后每次完全关闭上下文与进程，保留磁盘数据，以下各次启动均设置断网。30 次均可用。浏览器启动 P95 为 798.5，导航至 Worker 可查为 1,276。每行前两段之和的 P95 约为 2,032（忽略调用导航与实际开始之间的间隔），完整启动到可见就绪为 2,332。完整进程冷启动未满足 1,500 的目标，最后一列含 Playwright 等待开销。

另在同一浏览器配置内断网销毁并重建 30 个页面，随后在最后一页轮换 1,000 个不同物种的英文和学名。通过真实搜索框 input 事件开始计时，到首个 animation frame 观察到正确学名为止，未测物理屏幕绘制或输入法打字延迟。没有候选替代精确命中。数据只用于计时，不加入科学审校。starts 各列依次为 Worker 创建时刻、创建至 ready、导航至 ready、页面确认就绪。queries 各列为输入至发出请求、Worker 往返、回复至观察到结果、端到端、候选标志。各段 P95 不能直接相加。

|版本|导航至可查 P50 / P95|Worker 初始化含自检 P95|输入至结果 P50 / P95|
|---|---|---|---|
|0.10 基线|391 / 563|456|23 / 51|
|实验并行自检|385 / 634|528|20 / 40|
|0.11 最终串行|403 / 608|473|22 / 47|

最终版事件分发、Worker 往返、等待结果帧的 P95 分别为 4、19、28。主要启动耗时集中在 Worker 加载和本地校验阶段，尚未分解到单个存储调用。实验让两套名录各自串行、彼此并行，未见稳定启动收益，已撤回。最终版 Worker 文件与 0.10 同为 search-DYksd0GG.js。没有扩大缓存、移除检查或改变取消行为。并行实验首轮与其他任务重叠，表中只用独立重跑。早先 40 条并发回归值不能直接与本次独立测量比较。
