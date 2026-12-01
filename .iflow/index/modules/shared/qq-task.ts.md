## Responsibility
QQ 远程任务的数据模型、状态迁移、请求校验、结果摘要与文本分块。
## Coupled files
`shared/qq-command.ts` 解析的命令意图对应本模块任务字段与摘要提示。
## Contract
导出 `createQqTask`、`transitionQqTask`、`validateQqTaskRequest`、`buildQqTaskResult`、`formatQqTaskSummary`、`chunkQqText`。
## Invariants
`TERMINAL_STATUSES` 控制终态；分块上限 `3000` 字符或 `12000` 字节；幂等键由 adapter 与 msgId 生成。