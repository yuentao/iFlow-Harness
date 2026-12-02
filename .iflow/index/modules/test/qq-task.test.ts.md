## Responsibility
QQ 任务模型单元测试：覆盖创建、状态迁移、请求校验、结果构建、摘要格式化与文本分块。
## Coupled files
`outline` 未给出导入路径；覆盖 `createQqTask`、`transitionQqTask`、`validateQqTaskRequest` 等任务函数。
## Contract
验证状态链 `validated→queued→dispatched→running→succeeded`、等待审批恢复、终态拒迁移与时间戳保留。
## Invariants
标题按字符截断并处理 emoji；请求上限按 `DEFAULT_QQ_TASK_LIMITS` 校验；摘要模式区分 standard/summary/full。