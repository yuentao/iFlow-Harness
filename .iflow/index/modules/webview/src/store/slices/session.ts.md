## Responsibility
Session transcript/state slice with prompt sequence and optimistic switch locks.
## Coupled files
Types from `shared/messages`; uses `webview/src/store/runtime.ts` and `webview/src/store/types.ts`.
## Contract
Exports `SessionSlice` and `createSessionSlice`; provides `state`, `promptSeq`, `pending`, `beginPending`, `clearPending`.
## Invariants
`beginPending` sets a pending op and auto-clears after `PENDING_TIMEOUT_MS`. `promptSeq` marks outgoing sends.