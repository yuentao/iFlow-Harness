## Responsibility
QQ 回包可靠性缺口回归用例：运行中刷新只回进度、终态结果只送一次、陈旧结果与补偿重投、分片指纹与投影变更。

## Coupled files
`test/qq-service.fixtures.ts`
`src/qq/service.ts`
`shared/qq-task.ts`

## Contract
导入 `makeService`、`MemoryStore`、`inbound`、`SEED_BASE`、`seedTask`、`waitFor`、`lastTask`；引用 `QQ_RESULT_CHANGED_WHILE_DELIVERING`、`QQ_RESULT_UNDELIVERED`、`QQ_RESULT_RESTORE_RETRY_MS`、`QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS`、`fingerprintChunks`、`qqTaskProjectionChanged`。

## Invariants
仅断言，不定义生产逻辑。运行中刷新不得写中间 result。同一终态结果不得重复送达。