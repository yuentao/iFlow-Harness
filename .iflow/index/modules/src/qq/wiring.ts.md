## Responsibility
QQ 面板接线的纯逻辑与重启判定。

## Coupled files
摘要仅确认文件系统与技能扫描依赖，未列出仓库相对路径。

## Contract
导出轮询常量、连接字段、重启/工作区判定与终态判定函数。

## Invariants
仅 `enabled` 改动需要重启；轮询间隔 1500ms；零 vscode 依赖。