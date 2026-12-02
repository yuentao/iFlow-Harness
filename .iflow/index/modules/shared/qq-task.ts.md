## Responsibility
QQ 远程任务的数据模型与纯函数：任务创建、状态迁移、请求校验、结果摘要与文本分块。

## Coupled files
`shared/qq-task.ts`
`shared/qq-command.ts`

## Contract
导出 `createQqTask`、`transitionQqTask`、`validateQqTaskRequest`、`buildQqTaskResult`、`formatQqTaskSummary`、`chunkQqText`、`shortTaskId`、`isTerminalStatus` 与多项 `QqTask*` 类型及常量。

## Invariants
`TERMINAL_STATUSES` 定义终态集合；`formatQqTaskSummary` 末尾给出 `/qq status <id>`、`/qq log <id>` 提示。分块上限 `QQ_CHUNK_MAX_CHARS`=3000、`QQ_CHUNK_MAX_BYTES`=12000。