## Responsibility
覆盖 QQ 主会话中间正文轮同步：投递过滤、指纹去重、节流与分片。
## Coupled files
`test/qq-service.fixtures.ts`、`src/qq/service.ts`、`shared/qq-task.ts`
## Contract
使用 `makeService`、`seedTask` 断言 `deliverMainTurnText` 的 `delivered` 输出与长度。
## Invariants
只投 injected 的 main 任务；同一正文指纹不重发；终态/child/过短正文不投。