## Responsibility
生命周期与存储守卫用例：discard 守卫与 --force、取消失败、终态粘性、commitStatus 无操作、prune 与脱敏、重启补发、policy 投影。

## Coupled files
`test/qq-service.fixtures.ts`
`src/qq/service.ts`
`shared/qq-task.ts`

## Contract
导入 `MemoryStore`、`makeService`、`inbound`、`SEED_BASE`、`seedTask`、`lastTask`、`startRunningTask`；引用 `QQ_MAX_TRACKED_PROGRESS_SLOTS`、`shortTaskId`、`QqTask`、`QqTaskStatus`。

## Invariants
仅断言。非终态任务无 --force 拒绝丢弃并回「请先 /qq stop」。discard 产生独立终态 discarded 且记录 task_discarded 事件。