# BirdLate
个人离线观鸟工具。保护原文、版内 ID、出处与快照。同名不推定等价，严格模式禁补名，未决不作确定输出。禁止追踪、泄露个人或受限资料。实测并报未验项，未经授权不部署。

## 仅 UI/UX
纯数据、逻辑和工具维护跳过。界面任务用 Impeccable 4.13.22（.agents/skills/impeccable/SKILL.md，未注册则手动执行并注明）。
- 复用上下文，每会话首次需要时运行 tools/design context，不重复 init。按需补读 PRODUCT.md 产品约束、DESIGN.md 现行规范、docs/DESIGN-AUDIT.md 证据与待修项。
- 按需选 reference/ 指引。小改看对应状态或 clarify，编辑 UI 前读 craft-floor。结构改版结合三份资料与截图做 critique/audit，再选 distill、quieter、adapt、polish。生产入口测桌面和手机，验键盘、触控、可访问性、离线和异常，不提交私人截图。
- CLI 均经 tools/design，含改后 detect。离线、无遥测、不装钩子。首次校验 python3 tools/design_setup.py，仅显式加 --engine 安装修复本地引擎。失败则报告并直读资料。上游许可仅及对应材料。

Greenfield 开工先读 design/BRIEF.md 的「当前开发计划」；不重读已结案轮次。AGENTS 管执行与安全，PRODUCT 管产品及科学约束，DESIGN 管现行交互视觉规范，审计只记证据。允许替换旧导航、组件、表单、布局、测试定位符，不删业务断言。每轮更新原有权威文档，不建重复计划；发布前清理失效组件与样式。
