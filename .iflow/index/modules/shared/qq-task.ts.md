## Responsibility
QQ 远程任务领域模型：创建任务、状态迁移、请求校验、结果摘要与文本分块。
## Coupled files
`shared/qq-command.ts` 解析 `/qq` 命令并复用任务摘要中的状态/日志提示。
## Contract
导出 `createQqTask`、`transitionQqTask`、`validateQqTaskRequest`、`formatQqTaskSummary`、`chunkQqText` 等函数与限制常量。
## Invariants
终态由 `TERMINAL_STATUSES` 判定；请求按 `DEFAULT_QQ_TASK_LIMITS` 校验；分块受字符/字节上限约束。