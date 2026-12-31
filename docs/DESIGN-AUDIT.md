# BirdLate 0.14 设计基线

## 观察与下一轮验收

基于 cbbc20b 的 /birdlate/ 生产构建，Playwright Chromium，1280×844 与 390×844 CSS px，截图缩放因子 0.5。清洁上下文等离线就绪后断网。查 マガモ、收藏并打开记录、展开搜索范围、提交含未知与范围变化的四行鸟单、清空后打开本机导入。两宽度无页面横向溢出。只测到导入入口，未选私人文件。观察到根 favicon.ico 404。未测真机、软键盘、读屏、放大及其他引擎。未重跑业务全套。

*本次为单人审查，按官方 init、critique、audit 参考流程手动执行，未做两次独立评审。*

1. **优先一 · 让名字先出现。** 等范围命中也用大块黄底展示两端 ID 和事件，容易被当作警告。手机四行标题顶边在 695、796、897、998px，桌面为 464、565、666、767px。把确认状态及补名来源压成一行，按需展开证据。390×844 默认字号应完整看见中日两行及操作。另测拆并、未知和严格缺名，风险须直接显示且不可误复制。
2. **优先一 · 分离任务。** 展开范围后手机首名降到 1191px，批量完成后原单条首名仍在 1710px。保留语种按钮直达，将名录、输入限制和补名规则分组，收起后显示生效条件。批量编辑期间避免同时呈现另一套答案，返回保留输入、选项和焦点。验证异常筛选、纠正、撤销与 TSV 行号。
3. **优先二 · 导入步骤。** 手机文件标签被挤成多行，桌面说明与选择器分散。改为连续的下载、选择、确认步骤。显示 47.36 MB、本机使用、范围和备份限制。拒绝损坏文件后就地重选，旧包保持可查。
4. **优先二 · 收藏回看。** 快照原文、版号、时间和重查参数密排。首行保留鸟名、版本变化与待复核，时间和完整参数渐进展开。测 Esc、焦点归还、长名称、200% 字号与单手撤销。

下一轮在 360/390/768/1280/1440 下复测，分别记录键盘打开与关闭的可见操作。桌面保留稳定双栏、直接复制和放大。移动批量保留行号与异常筛选。

审查暂评（每项 0–4）可访问性 2、性能 2、视觉一致性 3、响应布局 2、信息完整性 3，共 12/20。性能仅观察断网交互，未跑计时基准。tools/design detect --json apps/web 返回空列表，context 在根目录报告 hasVisualImplementation=false，须主动定位 apps/web。分数是人工判断，不能作为 WCAG、性能或科学验收。

## 内部界面参考

- [Granola 50%](https://docs.granola.ai/help-center/taking-notes/ai-enhanced-notes) · [操作说明](https://docs.granola.ai/help-center/getting-started/granola-101) 保留原始输入与解释分层，引用按需查看，移动端收敛导航。
- [Things 3 20%](https://culturedcode.com/things/support/articles/2803584/) · [操作说明](https://culturedcode.com/things/support/articles/2785159/) 快速查找，键盘选取，当前任务始终清楚。
- [Linear 20%](https://linear.app/docs/filters) · [操作说明](https://linear.app/docs/creating-issues) 筛选作用于当前视图，临时编辑后恢复原上下文。
- [Raycast 10%](https://manual.raycast.com/search-bar) · [操作说明](https://manual.raycast.com/action-panel) 输入优先，常用动作就地提供，更多动作随选中项变化。

## 安装与复现

[入门](https://impeccable.style/tutorials/getting-started/) · [CLI](https://impeccable.style/docs/cli/) · [上下文](https://impeccable.style/docs/context/) · [FAQ](https://impeccable.style/faq/)

[上游](https://github.com/pbakaus/impeccable) 的 [固定版本](https://github.com/pbakaus/impeccable/releases/tag/skill-v4.13.22) 只取 universal.zip 中的 Codex 技能目录。保留同标签 LICENSE、NOTICE.md 与 [平台参考 MIT 文本](https://github.com/ehmo/platform-design-skills/blob/main/LICENSE)。未执行 npm 生命周期或安装钩子。Git 检出即有技能，Linux/macOS 在根目录运行以下命令。下载归档仅用于比对，可跳过前两行。

~~~sh
curl -fL https://github.com/pbakaus/impeccable/releases/download/skill-v4.13.22/universal.zip -o /tmp/impeccable-4.13.22.zip
python3 tools/design_setup.py --archive /tmp/impeccable-4.13.22.zip
python3 tools/design_setup.py
python3 tools/design_setup.py --engine
tools/design telemetry status
tools/design context
~~~

引擎 0.1.57 首次下载核对上游固定 SHA-256。仅在 Linux x64 实测。包装器隔离 HOME 与缓存，设置 IMPECCABLE_OFFLINE=1、IMPECCABLE_NO_UPDATE_CHECK=1、DO_NOT_TRACK=1，项目本地 telemetry=false。不要提交 .impeccable/。当前会话未原生注册技能，新会话发现仍待验证。安装与运行不影响 Pages 构建。
