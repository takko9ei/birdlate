---
name: BirdLate
colors:
  background: "#f7f7f0"
  ink: "#172d26"
  primary: "#185343"
  divider: "#d9e2d9"
typography:
  body:
    fontFamily: system-ui
    fontSize: 1rem
    lineHeight: 1.5
---
# Design System: BirdLate

## Overview
先保证科学正确和实际可用，再看操作效率、认知负担、信息层级、一致性、精致度与适度情感。克制自然，保持专业工具的信息密度。只借鉴真实操作原则，不复制素材。

## 内部界面参考

- [Granola 50%](https://docs.granola.ai/help-center/taking-notes/ai-enhanced-notes) · [操作说明](https://docs.granola.ai/help-center/getting-started/granola-101) 保留原始输入与解释分层，引用按需查看，移动端收敛导航。
- [Things 3 20%](https://culturedcode.com/things/support/articles/2803584/) · [操作说明](https://culturedcode.com/things/support/articles/2785159/) 快速查找，键盘选取，当前任务始终清楚。
- [Linear 20%](https://linear.app/docs/filters) · [操作说明](https://linear.app/docs/creating-issues) 筛选作用于当前视图，临时编辑后恢复原上下文。
- [Raycast 10%](https://manual.raycast.com/search-bar) · [操作说明](https://manual.raycast.com/action-panel) 输入优先，常用动作就地提供，更多动作随选中项变化。

## Colors
纸色 #f7f7f0，正文 #172d26，主色 #185343，弱分隔 #d9e2d9。暗色使用 apps/web/ui.module.css 对应变量。琥珀提示需判断的风险，状态必须有文字。正文对比度至少 4.5:1。

## Typography
系统无衬线 1rem/1.5，品牌 Georgia 粗体 1.65rem，学名属种斜体。按 lang 区分中日字形，长名称完整换行。交流视图 clamp(2rem,11vw,7rem)。

## Layout
常规查询、页头、管理区共用居中 51rem 阅读宽度，批量展开可用 1100px。搜索下划线是输入与释义的分界。默认字号下，宽屏语种列 5rem，鸟名和出处分列，窄屏将语种与补名说明放到鸟名下方。批量表转逐行卡片。避免大标题、大留白和欢迎统计。

## Elevation & Depth
词条直接排在纸色底上，靠对齐、字重和间距分层。禁止无意义渐变、发光、玻璃、嵌套卡片、胶囊徽章和装饰动画。

## Shapes
轻量控件，圆角适度，行操作用文字，整组操作实色强调。保留可见焦点与 44×44 CSS px 触控区，不能只靠悬停。

## Components
### 查名
输入、候选与答案沿同一轴向下读。输入法组合中不抢回车。候选先列原名，再列等级、学名、科与来源。严格缺名、独立目标、范围差异和未决在操作前明确显示。确定译名优先，补名、地区、并列标记紧邻，证据按需展开。复制与放大各一步，Esc 返回焦点。整组复制与收藏紧跟名称。

- 语言多选紧凑、可折叠、可扩展，保留排序和选中状态。
- 占位前标“例如”，空输入隐藏清空。占位与试查示例随机取自当前包已索引可查名称，按名录与包版本会话内稳定。不足则少显示，不编造，不列冗余统计。
- 数据包和本机名称入口置于页底。准备、失败重试、恢复与复核提示及时可见。

### 记录与批量
原查询作标题，日期与译名紧随，相同语种完全重复只读一次。保留名录版本和复核警示，按需展示完整时间、条件与版内 ID。不推造快照缺失的出处。重查返回输入框。恢复前展示文件、本机与去重后条数、覆盖风险和取消入口。批量优先名录方向、模式和输出顺序，保留原行号、异常筛选、纠错和撤销。条件变化与临时存储提示紧邻输入并可读屏。

### 栖声
仅采用第三轮「栖声」定稿，常规网格 100、笔宽 4.5、眼半径 3，小号 16–24px 用笔宽 6.3、眼半径 4 的简化原件。主题色 #185343，暖白 #f7f7f0。标签页、安装图标分用 tab 和 app 原件，核实安全圆后才声明 maskable。功能图标使用现有 24 网格、1.65 线宽、圆端圆角的原件，并保留文字标签。功能图标作为 CSS 遮罩随文字变色，页头 24px 用小号稿，30px 与 36px 用常规稿。
用 node tools/icons.mjs 生成 32px 标签、180px Apple Touch 与 192/512px 安装图标。仅独立 512px 安全版声明 maskable，456px 居中扩底，前景半径不得超过边长 40%。换资产时验证双入口离线重开。

## 验收
按影响范围测亮暗、360/390/768/1280/1440、长名、200% 字号、键盘与输入法、短屏、焦点、读屏、触控和离线重开。保留页面缩放，尊重减少动态效果。模拟与真机分列。
