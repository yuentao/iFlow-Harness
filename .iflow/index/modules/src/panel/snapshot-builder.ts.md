## Responsibility
Builds full snapshot or incremental block-patch messages for the webview.
## Coupled files
Uses shared message and session-state types.
## Contract
Exports input/result interfaces and `buildSnapshotMessage`.
## Invariants
Module stays free of `vscode` imports and keeps no mutable state.