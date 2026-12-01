## Responsibility
Runs memory maintenance/curation: budgets, merge suggestions, file reports, conflict handling, events.

## Coupled files
- src/memory/maintenance-meta.ts

## Contract
Exports budget constants, events file, maintenance types, MaintenanceConflictError, runMaintenance.

## Invariants
Managed section starts at iFlow Added Memories. Actions avoid occupied lines. Conflicts are reported per file.