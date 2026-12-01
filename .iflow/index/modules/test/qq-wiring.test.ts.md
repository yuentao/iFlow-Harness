## Responsibility
验证 QQ 配置接线辅助函数；终态判断、配置变更重启判断、工作区变更计划。
## Coupled files
src/qq/config.js、src/qq/wiring.js。
## Contract
导入 isTerminalSuperStatus、planQqWorkspaceChange、qqWorkspaceRootsChanged、shouldRestartOnPatch；使用完整 QqConfig 基准。
## Invariants
大小写/空白不敏感；运行态/未知值非终态；enabled 同值不重启。