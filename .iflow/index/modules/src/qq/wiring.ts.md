## Responsibility
Holds the pure, side-effect-free wiring decisions for the QQ panel: restart planning, workspace-root changes and super-session status checks.

## Coupled files
`src/qq/config.js`, `shared/super-status.js`

## Contract
Exports `QQ_SETTLE_POLL_MS`, `QQ_CONNECTION_FIELDS`, `shouldRestartOnPatch`, `qqWorkspaceRootsChanged`, `planQqWorkspaceChange`, `QqWorkspaceChangeAction`, `isSuperFailureStatus`, `isSuperCancelStatus`, `isSuperMergedStatus`. Re-exports terminal-status helpers from `shared/super-status.js`.

## Invariants
Only changes to `QQ_CONNECTION_FIELDS` (currently `enabled`) require rebuilding the QQ service. Terminal status vocabulary is single-sourced in `shared/super-status.js`. No vscode imports.