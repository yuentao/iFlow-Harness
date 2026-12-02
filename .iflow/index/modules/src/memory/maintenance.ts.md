## Responsibility
Runs one memory curation pass: L1 dedupe/merge actions plus L2 semantic merge suggestions, writes events log.
## Coupled files
`src/memory/maintenance-meta.ts`, `src/memory/files.ts`, `src/memory/maintenance-scheduler.ts`
## Contract
Exports `DEFAULT_GLOBAL_BUDGET_TOKENS`, `DEFAULT_PROJECT_BUDGET_TOKENS`, `MAINTENANCE_EVENTS_FILE`, `MaintenanceDeps`, `MaintenanceConflictError`, `MaintenanceReport`, `runMaintenance`.
## Invariants
Managed heading is `## iFlow Added Memories`. Global budget default 4000 tokens; project 2500. Conflicts raise `MaintenanceConflictError`.
