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
