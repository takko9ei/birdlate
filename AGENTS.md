# BirdLate

## 所有任务
保持分类范围、严格模式、出处、离线、个人库与键盘可访问性。不得提交私人数据或审查截图，不自动部署。上游技能许可仅适用于相应材料，项目仍为 UNLICENSED。

## 仅 UI / UX 工作
先读 PRODUCT.md、DESIGN.md 与相关的 docs/DESIGN-AUDIT.md。使用项目内固定版本的 Impeccable（.agents/skills/impeccable/SKILL.md），按本次任务读取对应 reference/；未注册时直接读取，不强制安装。已有设计上下文先复用再增量维护，只有缺失时才初始化。

新检出或技能文件变更后运行 python3 tools/design_setup.py；确需引擎且未安装时才显式运行 python3 tools/design_setup.py --engine。所有技能 CLI 均通过 tools/design（包括 context）；引擎不可用时按技能降级路径继续，保持离线、遥测关闭，不安装全局技能、钩子或上传内容。

按需做 critique/audit，优先解决实际问题（distill、quieter、clarify、adapt、polish 等），不必为小改动机械执行全部流程。通过生产入口在相关桌面及手机宽度实际操作、截图、复审；说明未测项。
