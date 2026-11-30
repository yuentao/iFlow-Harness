## Responsibility
Schedules recurring memory maintenance and persists scheduler state.

## Coupled files
src/memory/maintenance.ts

## Contract
Exports scheduler constants, capacityCooldownMs, loadState, saveState, MaintenanceScheduler.

## Invariants
Stops after MAX_CONSECUTIVE_FAILURES; capacity runs use capacityCooldownMs.