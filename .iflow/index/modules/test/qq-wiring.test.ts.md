## Responsibility
QQ 接线辅助函数的单元测试：覆盖终态判断、补丁重启、工作区变更规划与根目录变化。
## Coupled files
`../src/qq/config.js`、`../src/qq/wiring.js`；依赖 vitest。
## Contract
测试 `isTerminalSuperStatus`、`shouldRestartOnPatch`、`planQqWorkspaceChange`、`qqWorkspaceRootsChanged`。
## Invariants
终态判断大小写/空白不敏感；运行态与未知值非终态；`enabled` 同值不触发重启。