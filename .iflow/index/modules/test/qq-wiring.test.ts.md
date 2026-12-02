## Responsibility
覆盖 QQ 接线纯函数：终态判定、补丁重启判定与工作区变更计划。

## Coupled files
`src/qq/config.ts`
`src/qq/wiring.ts`

## Contract
`isTerminalSuperStatus` 对标准终态与上游别名判终态，对运行态与未知值判否。`shouldRestartOnPatch` 仅连接类字段变化时返回真。

## Invariants
终态判定大小写与空白不敏感。同值补丁不触发重启。
