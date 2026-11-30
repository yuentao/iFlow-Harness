## Responsibility
Runs memory maintenance, applies curated edits, and writes event logs.

## Coupled files
src/memory/maintenance-scheduler.ts

## Contract
Exports budgets, MAINTENANCE_EVENTS_FILE, MaintenanceDeps, MaintenanceReport, MaintenanceConflictError, runMaintenance.

## Invariants
Managed heading is iFlow Added Memories; events append to events.ndjson.