## Responsibility
`MaintenanceScheduler` 定时器、并发、状态持久化与退避行为的单元测试。

## Coupled files
`src/memory/maintenance-scheduler.ts`, `src/memory/maintenance.ts`

## Contract
用假 deps 与假定时器驱动 `runNow`、`getState`、`loadState/saveState`；断言 `MAX_CONSECUTIVE_FAILURES`。

## Invariants
临时目录在 `afterAll` 清理。时钟固定为 `2026-11-24T00:00:00.000Z`。
