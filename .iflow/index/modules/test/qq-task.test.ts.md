## Responsibility
覆盖 QQ 任务模型：创建、状态迁移、请求校验、结果构建、摘要格式化与分片。

## Coupled files
未在输入中确认

## Contract
校验 `transitionQqTask` 合法/非法迁移、`validateQqTaskRequest` 边界、`formatQqTaskSummary` 三档与 `chunkQqText` 预算。

## Invariants
状态链 validated→queued→dispatched→running→succeeded。终态不可再迁移。emoji 按码点计数。
