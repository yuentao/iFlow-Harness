## Responsibility
验证 QQ 工作区切换与配置补丁重启判定。
## Coupled files
src/qq/config.js
src/qq/wiring.js
## Contract
调用 isTerminalSuperStatus、planQqWorkspaceChange、qqWorkspaceRootsChanged、shouldRestartOnPatch。
## Invariants
终态别名大小写/空白不敏感；仅连接类字段 enabled 变化触发重启。