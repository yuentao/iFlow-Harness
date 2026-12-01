# shared/qq-task.ts

## Responsibility
定义 QQ 远程任务模型、状态与策略类型，以及创建、校验、状态流转、摘要格式化与文本分片接口。

## Coupled files
shared/qq-command.ts（共用 /qq 命令与摘要状态提示命名）。

## Contract
导出 createQqTask、transitionQqTask、validateQqTaskRequest、buildQqTaskResult、formatQqTaskSummary、chunkQqText 及 QqTask。

## Invariants
QQ_TASK_TITLE_MAX_CHARS 为 24，QQ_CHUNK_MAX_CHARS 为 3000，QQ_CHUNK_MAX_BYTES 为 12_000；节选在 QqTaskPending 处截断。