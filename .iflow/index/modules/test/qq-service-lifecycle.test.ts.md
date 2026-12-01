## Responsibility
覆盖 QQ 服务重启恢复、看板投影、保留期 prune 与 worktreePath 相关行为。
## Coupled files
`test/qq-service.fixtures.ts`、`src/qq/service.ts`、`shared/qq-task.ts`
## Contract
使用 `MemoryStore`、`makeService` 断言 `start` 恢复、`listTasks` 排序与 `getTask` 投影。
## Invariants
重启把非终态任务标为 `failed(host_restarted)`；超过保留期任务被清理；终态任务保留。