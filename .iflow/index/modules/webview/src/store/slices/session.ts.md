## Responsibility
Session state, prompt sequence, and optimistic switch lock for pending operations.

## Coupled files
- `webview/src/store/runtime.ts`

## Contract
Exports `SessionSlice`, `createSessionSlice`. Provides `state`, `promptSeq`, `pending`, `beginPending`, `clearPending`.

## Invariants
`beginPending` clears prior timer and sets `PENDING_TIMEOUT_MS`. Timeout clears pending. `clearPending` cancels the timer.