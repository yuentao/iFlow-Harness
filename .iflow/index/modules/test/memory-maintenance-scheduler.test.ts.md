## Responsibility
测试 MaintenanceScheduler 的调度、状态持久化、空闲触发与并发运行。
## Coupled files
耦合 MaintenanceScheduler、MaintenanceDeps；使用 vitest、node:fs、node:os、node:path。
## Contract
覆盖 runNow、getState、loadState、saveState、MAX_CONSECUTIVE_FAILURES。
## Invariants
临时目录清理；CLOCK 固定为 2026-11-24T00:00:00.000Z；失败重试上限。