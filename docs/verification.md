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

Debian 13 x86_64，系统 Chromium 156.0.8078.79 headless，Playwright，localhost Vite preview 生产包。总文件 547067 B，其中单独数据 81477 B。pytest 2、Vitest 5、Chromium 2 通过。390×900 和 1280×900 均检查中日及半角检索、部分词候选、放大退出、整组换行剪贴板、旧名及独立输出、断网关闭标签再开、偏好保持、查询操作页面请求数为零。360/390/768/1280/1440 验证两行结果无页面横溢。共享浏览器上下文内模拟断网，不等同系统进程重启。

最终运行从导航前到可见就绪标志，390 首开 1491 ms，断网重开 1182 ms。1280 首开 1471 ms，断网重开 762 ms。每项仅一次，含 Playwright 调度，不推断 P95。未测内存、1,000 查询、30 冷启动、真实粘贴耗时或 200% 读屏。

Firefox 初始 profile 不可用，改为可写 HOME 后 browserContext.newPage Target crashed。WebKit 缺 GTK4、Graphene、HarfBuzz ICU、Manette、Hyphen、GLESv2。两者未验收。iPhone Safari、主屏幕、Windows、Android、iPad、Mac 未实测。未做正式科学审校，样例不可外推。
