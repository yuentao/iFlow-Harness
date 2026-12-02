## Responsibility
主会话中间正文轮同步用例：只投 injected 的 main 任务、整轮正文指纹去重、终态/child/过短正文不投、超长正文复用 chunkQqText、notifyBoundUser 绑定校验。

## Coupled files
`test/qq-service.fixtures.ts`
`src/qq/service.ts`
`shared/qq-task.ts`

## Contract
导入 `MemoryStore`、`makeService`、`inbound`、`seedTask`、`ServiceFixture`；引用 `QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS`、`shortTaskId`、`QqTask`。

## Invariants
仅断言。指纹未变的同一段正文不重发。终态任务与 child 渠道任务不投正文。