## Responsibility
测试 MaintenanceScheduler 的定时、状态持久化、失败计数与并发 runNow。
## Coupled files
src/memory/maintenance-scheduler.js; src/memory/maintenance.js
## Contract
覆盖 loadState、saveState、MAX_CONSECUTIVE_FAILURES、手动运行与空闲触发。
## Invariants
使用临时 home 和假定时器；断言 statePath 持久化与并发保护。