## Responsibility
Regression tests for ChatPanel context-usage warning toasts, dismiss messages, and persisted session usage state.

## Coupled files
`src/panel/panel.js`, `shared/messages.js`, `test/vscode-stub.js`, Node fs/os/path/url, `vitest`, `vscode`.

## Contract
Asserts `evaluateContextWarning` posts toast/dismissToast and reads or updates workspace usage state.

## Invariants
Uses posted toast/dismiss messages; temp storage isolates tests; usage snapshots drive warning evaluation.