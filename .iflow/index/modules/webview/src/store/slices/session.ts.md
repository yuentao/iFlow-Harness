## Responsibility
Session slice: main session state, prompt sequence counter, and optimistic switch lock.

## Coupled files
`webview/src/store/runtime.ts`
`webview/src/store/types.ts`
`shared/messages`

## Contract
Exports `SessionSlice` and `createSessionSlice`. Fields `state`, `promptSeq`, `pending`; actions `beginPending`, `clearPending`.

## Invariants
`beginPending` arms a `PENDING_TIMEOUT_MS` timer via `rt.pendingTimer` that auto-clears the lock. `clearPending` clears that timer.
