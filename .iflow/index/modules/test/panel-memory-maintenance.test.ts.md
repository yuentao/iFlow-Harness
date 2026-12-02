# test/panel-memory-maintenance.test.ts

## Responsibility
Seam tests for memory-maintenance wiring: adapters built from panel.ts, `MaintenanceScheduler`, idle lock and cross-window memory lock, plus curate-reply posting.

## Coupled files
`src/panel/panel.ts` — `buildMemoryMaintenanceDeps`, `createMemoryMaintenanceLock`, `isMemoryMaintenanceIdle`, lock constants.
`src/memory/maintenance.ts` — `MaintenanceDeps`, `runMaintenance`.
`src/memory/maintenance-scheduler.ts` — `MaintenanceScheduler`.
`src/memory/files.ts` — `sha256`.
`shared/memory-curate.ts` — `estimateMarkdownTokens`.

## Contract
Fake deps and fake timers drive `scheduler.runNow`; a real `ChatPanel` instance with replaced `internals.maintenance` checks the `memoryCurated` post.

## Invariants
Filesystem access is confined to `mkdtempSync` temp dirs; all are removed in `afterAll` with `rmSync`. `~/.iflow` is never touched.
