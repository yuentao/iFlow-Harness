## Responsibility
承载轮次快照服务：封装 CheckpointManager、会话警告门、索引持久化链与恢复重锚。
## Coupled files
src/panel/checkpoints.ts；src/panel/panel.ts（委托方，不反向导入）。
## Contract
导出 CheckpointServiceDeps、CheckpointService；提供轮次捕获、恢复、保留/重锚与索引持久化。
## Invariants
此模块不得导入 src/panel/panel.ts；ChatPanel 保留同名薄委托以维持契约。