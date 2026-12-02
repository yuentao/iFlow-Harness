## Responsibility
Schedules memory curation by interval or token-budget capacity, with cooldown, failure cap, and cross-process lock.
## Coupled files
`src/memory/maintenance.ts`, `src/memory/files.ts`, `shared/memory-curate.ts`
## Contract
Exports `MAX_CONSECUTIVE_FAILURES`, `DEFAULT_TICK_MINUTES`, `DEFAULT_TOTAL_TOKEN_BUDGET`, `MIN_CAPACITY_COOLDOWN_MS`, `capacityCooldownMs`, `SchedulerState`, `MaintenanceSchedulerOptions`, `loadState`, `saveState`, `MaintenanceScheduler`.
## Invariants
Interval timers are `unref()`-ed. `start()` is idempotent. Capacity cooldown is `max(6h, intervalDays/4)`. `runNow("manual")` bypasses gates.
