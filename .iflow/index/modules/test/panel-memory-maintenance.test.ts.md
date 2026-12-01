## Responsibility
Tests memory maintenance scheduler, deps adapters, cross-window lock, and curate reply in ChatPanel.
## Coupled files
`src/panel/panel.js`, `src/memory/maintenance-scheduler.js`, `src/memory/maintenance.js`, `src/memory/files.js`, `shared/memory-curate.js`
## Contract
Uses fake `MaintenanceDeps` and clock; calls `runNow`, `runMaintenance`, and lock helpers from `panel.js`.
## Invariants
Only temp dirs used; lock TTL and idle checks are exercised; `memoryCurated` reply is posted.