## Responsibility
覆盖 QqService 重启恢复、看板投影与保留期清理。
## Coupled files
依赖共享夹具 `test/qq-service.fixtures.ts`；使用 QQ_DEFAULT_RETENTION_DAYS 与 shortTaskId。
## Contract
验证 start() 标记非终态为 failed(host_restarted)、listTasks 降序、prune 使用保留天数。
## Invariants
已终态任务重启不变；中断任务清 pending；保留期 0 可清空。