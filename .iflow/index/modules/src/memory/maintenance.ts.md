## Responsibility
执行一轮记忆整理：L1 确定性动作与 L2 语义合并建议，输出报告与事件日志。

## Coupled files
- src/memory/maintenance-meta.ts
- src/memory/maintenance-scheduler.ts

## Contract
导出 runMaintenance、MaintenanceConflictError、DEFAULT_GLOBAL_BUDGET_TOKENS、DEFAULT_PROJECT_BUDGET_TOKENS、MAINTENANCE_EVENTS_FILE。

## Invariants
只改写 `## iFlow Added Memories` 托管区块。L1 与 L2 动作占用行不得冲突。预算缺省时按 scope 回退默认值。