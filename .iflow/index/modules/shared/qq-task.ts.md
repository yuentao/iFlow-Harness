## Responsibility
QQ 远程任务领域模型：创建、状态迁移、校验、结果格式化与分片。
## Coupled files
`shared/qq-command.ts` 共用 `/qq` 命令命名。
## Contract
导出 `createQqTask`、`transitionQqTask`、`validateQqTaskRequest`、`buildQqTaskResult`、`chunkQqText`。
## Invariants
终态由 `TERMINAL_STATUSES` 定义；标题上限 `QQ_TASK_TITLE_MAX_CHARS`；分片上限 3000 字符/12000 字节。