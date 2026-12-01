## Responsibility
覆盖 QQ 终态映射与结果回传：合并策略、失败原因、结果分片与重试。
## Coupled files
`test/qq-service.fixtures.ts`、`src/qq/service.ts`、`shared/qq-task.ts`
## Contract
使用 `makeService`、`seedTask` 断言 `listTasks` 状态、`merges` 调用与 `summaryChunks` 输出。
## Invariants
未自动合并且有分支时进 `needs_review`；自动合并失败进 `needs_review`；读不到结果记 `failed(no_outcome)`。