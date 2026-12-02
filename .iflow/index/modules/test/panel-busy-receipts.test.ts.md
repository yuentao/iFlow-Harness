## Responsibility
Host-side tests for in-flight state and failure receipts of async panel operations: session delete, message delete, rollback, settings writes and model-list refresh.

## Coupled files
`src/panel/panel.ts`, `src/acp/models-query.ts` (`acpSessionFilePath`).

## Contract
The `initializing` lock carries a reason; webview message routing has one unified catch; failures surface as in-panel receipts through `store.sendToast`.

## Invariants
`deleteUserMessage` is held running by a test gate; CLI history for `busy-session` is seeded at `acpSessionFilePath("busy-session")`.
