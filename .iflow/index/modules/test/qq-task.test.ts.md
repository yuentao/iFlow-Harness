## Responsibility
覆盖 QQ 任务模型、状态迁移、请求校验、结果构建与文本分块/摘要格式化。
## Coupled files
大纲未列出导入路径。
## Contract
覆盖 createQqTask、transitionQqTask、validateQqTaskRequest、buildQqTaskResult、formatQqTaskSummary、chunkQqText。
## Invariants
测试位于 test/；覆盖 QQ_TASK_TITLE_MAX_CHARS 与 DEFAULT_QQ_TASK_LIMITS。