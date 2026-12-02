# src/memory/maintenance-scheduler.ts

## Responsibility
Runs memory maintenance on periodic or capacity triggers; tracks state, failures, cooldown, and timers.

## Coupled files
Imports `./files.js`, `./maintenance.js`, `../../shared/memory-curate.js`.

## Contract
Exports limit constants, `capacityCooldownMs`, state/options types, `loadState`, `saveState`, and `MaintenanceScheduler`.

## Invariants
`start()` is idempotent. Capacity runs cool down for max(6h, intervalDays/4); 3 failures disable.