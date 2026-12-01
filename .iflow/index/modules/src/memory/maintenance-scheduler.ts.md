## Responsibility
Runs periodic memory maintenance and persists scheduler state.
## Coupled files
`src/memory/maintenance.ts` for `runMaintenance`; file helpers for state I/O.
## Contract
Exports `MaintenanceScheduler`, load/save state, cooldown and failure constants.
## Invariants
Stops after `MAX_CONSECUTIVE_FAILURES`; capacity cooldown is at least six hours.