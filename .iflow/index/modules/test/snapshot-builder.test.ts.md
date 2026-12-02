## Responsibility
Pins the exact wire shape of `buildSnapshotMessage` for full snapshots and tail patches after extraction from `SessionStore.pushSnapshot()`.

## Coupled files
`src/panel/snapshot-builder.ts`, `shared/messages.ts`, `shared/super-agent.ts`

## Contract
Uses `initialSessionState()` and `stamped()` helpers. Asserts `message.state` is a shallow shell copy with `blocks` by reference. Covers empty session, streaming blocks, super sessions, queued prompts and pending approval.

## Invariants
`blockVersion` is stamped like `SessionStore.pushSnapshot()`. Assertions must stay byte-for-byte equivalent through host/store refactors.
