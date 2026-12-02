## Responsibility
重启恢复与看板投影用例：start() 把非终态任务标记 failed(host_restarted)、listTasks 排序与结果统计映射、保留期清理。

## Coupled files
`test/qq-service.fixtures.ts`
`src/qq/service.ts`
`shared/qq-task.ts`

## Contract
导入 `MemoryStore`、`makeService`、`inbound`、`SEED_BASE`、`seedTask`、`waitFor`、`lastTask`；引用 `QQ_DEFAULT_RETENTION_DAYS`、`shortTaskId`。

## Invariants
仅断言。失败恢复任务的 failure.code 为 host_restarted 且 pending 被清空。listTasks 按 updatedAt 降序。