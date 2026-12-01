## Responsibility
Plans and applies memory maintenance, budgets, events and conflict reports.
## Coupled files
`src/memory/maintenance-meta.ts` for fact metadata; backup module for backups.
## Contract
Exports budgets, event log path, report types, conflict error and `runMaintenance`.
## Invariants
Managed memories live under the managed memories heading; writes detect conflicts.