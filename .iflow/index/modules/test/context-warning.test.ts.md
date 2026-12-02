## Responsibility
Tests ChatPanel context-warning toast: `evaluateContextWarning` fires toasts/dismissToast messages from usage snapshots.

## Coupled files
`src/panel/panel.js`, `shared/messages.js`, `test/vscode-stub.js`

## Contract
Builds a stub `ExtensionContext` with Map-backed state, temp `storageDir`, `setConfigOverrides`, and inspects `posted` messages for `toast`/`dismissToast`.

## Invariants
Toasts and dismisses are matched by `type` on webview messages. Uses `SessionUsageUi` from `shared/messages.js`.
