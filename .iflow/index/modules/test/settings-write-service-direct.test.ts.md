## Responsibility
Direct tests for `SettingsWriteService` plus thin ChatPanel delegation wiring, with injected narrow deps (config, globalState, toast, log).

## Coupled files
`src/panel/settings-write-service.ts`, `src/panel/panel.ts`, `vscode`.

## Contract
Asserts writes go only through `getConfiguration("iflow").update(key, value, Global)` — never whole-file writes. Failure toast must carry the real VSCode rejection reason. Panel delegates `writeUserSetting`, `readUserSetting`, `applyPendingSettings`.

## Invariants
`attempts` records only key/value/target (no file write surface). Pending writes stash keyed by `iflow.pendingSettingsWrites`.