# 2026-12-30 云端检查

Debian 13 x86_64，系统 Chromium 156.0.8078.79 headless，Playwright，localhost Vite preview 生产包。总文件 547067 B，其中单独数据 81477 B。pytest 2、Vitest 5、Chromium 2 通过。390×900 和 1280×900 均检查中日及半角检索、部分词候选、放大退出、整组换行剪贴板、旧名及独立输出、断网关闭标签再开、偏好保持、查询操作页面请求数为零。360/390/768/1280/1440 验证两行结果无页面横溢。共享浏览器上下文内模拟断网，不等同系统进程重启。

最终运行从导航前到可见就绪标志，390 首开 1491 ms，断网重开 1182 ms。1280 首开 1471 ms，断网重开 762 ms。每项仅一次，含 Playwright 调度，不推断 P95。未测内存、1,000 查询、30 冷启动、真实粘贴耗时或 200% 读屏。

Firefox 初始 profile 不可用，改为可写 HOME 后 browserContext.newPage Target crashed。WebKit 缺 GTK4、Graphene、HarfBuzz ICU、Manette、Hyphen、GLESv2。两者未验收。iPhone Safari、主屏幕、Windows、Android、iPad、Mac 未实测。未做正式科学审校，样例不可外推。
