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
0.14 的基线取自 apps/web/ui.module.css。决策依次看功能与正确性、效率与认知负担、信息层级、简洁一致、精致辨识度、适度情感。优先保留有效信息密度。

## Colors
暖白底，墨色正文。--green 用于主操作和焦点，--line 用于弱分隔。后续把琥珀色留给需判断的风险，已核范围采用静态说明。任何状态都有文字。

## Typography
系统无衬线正文，品牌 Georgia 粗体 1.65rem。学名属种斜体。交流视图 clamp(2rem,11vw,7rem)。中日文按 lang 回退，长名换行，操作让位给正文。

## Layout
最大宽 1100px，安全区与 16px 页边，8px 间隔。宽屏左右 4fr/6fr，间隔 5%。窄屏输入和结果连续，批量表转逐行卡片。避免大标题、大留白和欢迎统计。

## Elevation & Depth
现有轻影 0 8px 32px #153f3007。后续依靠对齐、间距和文字层级，限制边框与阴影，禁止无意义渐变、发光、玻璃效果。

## Shapes
当前圆角含 10/12/14/20px。后续收敛控件与浮层两级。避免嵌套卡片、夸张圆角、胶囊徽章和装饰图标。

## Components
高频动作紧邻名称，低频动作有可见文字入口。保留快捷键及焦点返回，移动端键盘出现时优先保证搜索和首个答案。区分准备、空、无命中、待核、缺名、失败可重试和离线可用。禁用时说明原因。动效只解释状态变化，尊重减少动态效果。避免营销模板、空洞极简和通用组件拼接。新规范须在真实任务中验证后再固化。
