## Responsibility
验证 QQ 任务模型、状态机、请求校验、结果构建与文本摘要。
## Coupled files
无（片段未列导入路径）。
## Contract
调用 createQqTask、transitionQqTask、validateQqTaskRequest、buildQqTaskResult、formatQqTaskSummary、chunkQqText。
## Invariants
状态链 validated→queued→dispatched→running→succeeded；终态不可回退；字符与附件限制生效。