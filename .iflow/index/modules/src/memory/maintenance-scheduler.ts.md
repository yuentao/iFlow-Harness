## Responsibility
记忆整理调度：按周期与容量预算触发 runMaintenance，含冷却、失败计数与定时器管理。

## Coupled files
- src/memory/files.ts
- src/memory/maintenance.ts

## Contract
导出 MaintenanceScheduler、loadState、saveState、capacityCooldownMs、MAX_CONSECUTIVE_FAILURES、DEFAULT_TICK_MINUTES。

## Invariants
setInterval 句柄必须 unref。start() 幂等，dispose() 后 tick 直接返回。容量冷却取 max(6 小时, intervalDays/4)。