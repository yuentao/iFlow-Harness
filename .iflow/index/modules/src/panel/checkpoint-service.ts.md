## Responsibility
阶段 4 拆分自 `panel.ts` 的轮次检查点服务：影子仓快照、警告门、索引持久链与恢复重锚。

## Coupled files
依赖 `src/panel/checkpoints.ts` 的 `CheckpointManager`；状态类型来自 `shared/messages.ts`；错误消息来自 `src/acp/jsonrpc.ts`。

## Contract
导出 `CheckpointServiceDeps` 与 `CheckpointService`。索引写入走 `checkpointPersistChain` 与临时文件 rename。

## Invariants
该模块永不 import `panel.ts`；`ChatPanel` 保留同名薄委托以维持契约。`panel.ts` 为宿主。