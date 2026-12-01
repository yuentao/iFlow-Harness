## Responsibility
提供 QQ 服务测试共享夹具：内存 store、host 桩、配置工厂、任务种子与等待工具。
## Coupled files
`src/qq/adapter/types.ts`、`src/qq/config.ts`、`src/qq/pending-users.ts`、`src/qq/service.ts`、`src/qq/store.ts`、`shared/qq-task.ts`
## Contract
导出 `MemoryStore`、`makeService`、`inbound`、`seedTask`、`waitFor`、`lastTask`、`summaryChunks`、`startRunningTask`。
## Invariants
`MemoryStore.pruneTasks` 只删终态且超过保留期记录；夹具不含用例。