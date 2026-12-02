## Responsibility
Pure wiring logic for the QQ panel: restart decisions, workspace-change planning and super-session terminal status checks.

## Coupled files
Imports `./config.js` and `../../shared/super-status.js`; re-exports `isTerminalSuperStatus` and `qqSuperStatusKey`.

## Contract
Exports `shouldRestartOnPatch`, `planQqWorkspaceChange`, `qqWorkspaceRootsChanged`, `QQ_CONNECTION_FIELDS`.

## Invariants
Only the `enabled` field requires a QQ service restart; other settings hot-update the running config object.