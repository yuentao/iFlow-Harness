# test/memory-maintenance.test.ts

## Responsibility
Tests maintenance dedupe, writes, backups, event log, conflict handling, token budgets.

## Coupled files
Imports `src/memory/maintenance.js`, `src/memory/files.js`, `shared/memory-curate.js`, `shared/messages.js`, `vitest`.

## Contract
Covers curation plans, writes, backups, events, conflict errors, per-file failures, token estimates.

## Invariants
Conflicts raise `MaintenanceConflictError`; events are NDJSON; healthy files still process after failures.