# BirdLate

每轮界面工作先读 PRODUCT.md、DESIGN.md 与 docs/DESIGN-AUDIT.md。项目技能为 Impeccable 4.13.22，入口 .agents/skills/impeccable/SKILL.md，参考文件位于同目录 reference/。新会话在仓库根目录用 /skills 或输入 $ 检查发现情况。若未注册，手动读取入口与对应参考文件，并注明执行方式。

首次校验 python3 tools/design_setup.py。仅首次需要引擎时显式运行 python3 tools/design_setup.py --engine。所有技能 CLI 步骤一律使用 tools/design 包装器，包括 tools/design context。保持离线、遥测关闭，不安装全局技能、钩子或上传内容。技能流程用 $impeccable init 初始化，已有文档先审阅再增量维护。

按任务使用 $impeccable critique 和 $impeccable audit，随后按优先级选择 distill、quieter、clarify、adapt、polish。用生产入口在桌面和手机宽度实际操作、截图、复审，说明未测项。不得提交私人数据或审查截图。保持分类范围、严格模式、出处、离线、个人库与键盘可访问性。不要自动部署。上游技能许可仅适用于相应材料，项目仍为 UNLICENSED。
