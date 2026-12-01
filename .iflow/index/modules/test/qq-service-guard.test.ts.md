## Responsibility
覆盖 QQ 任务 discard 守卫、取消失败、终态粘性、prune、脱敏与单调时钟。
## Coupled files
`test/qq-service.fixtures.ts`、`src/qq/service.ts`、`shared/qq-task.ts`
## Contract
使用 `makeService`、`startRunningTask` 断言 `discards`、事件、任务状态与 `commitStatus` 返回值。
## Invariants
非终态任务拒绝丢弃；`--force` 才强制丢弃；丢弃是独立终态。