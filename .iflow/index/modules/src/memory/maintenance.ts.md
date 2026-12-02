# src/memory/maintenance.ts

## Responsibility
Runs memory maintenance: budget checks, L1 curation actions, L2 semantic merge suggestions, and reports.

## Coupled files
Consumes `MemoryMaintenanceMeta`; writes `events.ndjson`; uses managed memory marker.

## Contract
Exports budget/events constants, conflict error, maintenance types, and `runMaintenance`.

## Invariants
Managed facts sit under `## iFlow Added Memories`. L1 actions avoid occupied lines; L2 merges reject clashes.