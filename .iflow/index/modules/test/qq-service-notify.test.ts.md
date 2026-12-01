## Responsibility
覆盖 QqService 主会话中间正文轮同步与通知去重。
## Coupled files
依赖共享夹具 `test/qq-service.fixtures.ts`；使用 QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS 与 QqTask。
## Contract
验证 deliverMainTurnText 仅投 injected main、整轮正文指纹去重、超长复用 chunkQqText。
## Invariants
终态/child/过短正文不投；标题化只作用展示位；同一段不重复发。