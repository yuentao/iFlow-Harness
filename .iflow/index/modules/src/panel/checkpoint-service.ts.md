## Responsibility
从 ChatPanel 拆出的轮次级工作区检查点服务。管理 CheckpointManager、告警门、持久化链与恢复重锚。

## Coupled files
- src/panel/checkpoints.ts
- src/panel/panel.ts

## Contract
导出 CheckpointService 与 CheckpointServiceDeps。为 ChatPanel 同名薄委托提供捕获、保留与恢复。

## Invariants
不反向 import ChatPanel 模块。保持既有 ChatPanel 委托契约。恢复前检查脏文档并确认。