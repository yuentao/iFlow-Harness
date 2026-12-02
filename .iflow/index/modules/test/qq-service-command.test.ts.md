## Responsibility
测试 QqService `/qq` 命令处理：help、未知子命令、status 列表与短 id 解析、绑定验证码与刷新回执。

## Coupled files
`test/qq-service.fixtures.ts`, `shared/qq-task.ts`

## Contract
依赖 `MemoryStore`、`makeService`、`inbound`、`SEED_BASE`、`seedTask`、`waitFor`、`lastTask`、`shortTaskId` 夹具。

## Invariants
status 无编号只回最近 5 条并按 updatedAt 倒序。短 id 唯一命中生效、多命中回歧义、未知回未找到。摘要首行展示可读标题。
