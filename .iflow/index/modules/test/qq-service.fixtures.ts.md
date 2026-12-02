## Responsibility
QqService 测试共享夹具：内存 MemoryStore、假 host、makeService / makeConfig、inbound、seedTask、waitFor、summaryChunks、lastTask 与 startRunningTask。

## Coupled files
`src/qq/service.ts`
`src/qq/store.ts`
`src/qq/config.ts`
`src/qq/adapter/types.ts`
`src/qq/pending-users.ts`
`shared/qq-task.ts`

## Contract
导出 `MemoryStore`、`makeService`（options 含 config/store/now/monotonicNow/deliveryRetryDelayMs/taskRetentionDays/binderOpenid）、`inbound`、`SEED_BASE`、`seedTask`、`waitFor`、`summaryChunks`、`lastTask`、`APPROVAL_CODE_PATTERN`、`startRunningTask`；类型 `ServiceFixture`、`HostFixture`、`DeliveredText`。

## Invariants
由 test/qq-service.test.ts 拆分而来，不含任何用例。MemoryStore.pruneTasks 只删终态且超保留期记录并记录 pruneCalls。