## Responsibility
调度记忆整理任务：按周期或总 token 超预算触发 runMaintenance，并持久化调度状态。

## Coupled files
依赖 src/memory/files.ts 与 src/memory/maintenance.ts。

## Contract
导出 MaintenanceScheduler、capacityCooldownMs、loadState、saveState、SchedulerState。

## Invariants
连续失败达 MAX_CONSECUTIVE_FAILURES(3) 停用；容量触发受 MIN_CAPACITY_COOLDOWN_MS 冷却限制；定时器需 unref。