## Responsibility
QqService 终态映射与结果回传用例：needs_review / succeeded / failed(no_outcome)、自动合并开关、resultDetail 分片、投递重试与进度节流。

## Coupled files
`test/qq-service.fixtures.ts`
`src/qq/service.ts`
`shared/qq-task.ts`

## Contract
导入 `makeService`、`MemoryStore`、`inbound`、`seedTask`、`waitFor`、`summaryChunks`、`lastTask`；引用 `QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS` 与 `QqResultDetail`。

## Invariants
仅断言。autoMerge 关闭且有分支时为 needs_review 且不调用 mergeTask。读不到结果时 errorMessage 含「没有返回任务结果」。