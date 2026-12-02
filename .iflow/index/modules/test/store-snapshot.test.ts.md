## Responsibility
Tests P-1 incremental snapshots: `SessionStore` pushes a full snapshot anchor or an incremental tail `blockPatch`, and the shared `applyBlockPatch` merge helper.

## Coupled files
`src/panel/store.ts`, `shared/messages.ts`, `shared/session-state.ts`, `src/acp/protocol.ts`

## Contract
`makeStore()` captures every wire message with `flushIntervalMs: 5`. Also covers `toolReverted`, `sendToast`, `deleteUserMessage`, `withoutPlanModes` and JSON round-trip of patches.

## Invariants
Patches are classified by tail fingerprints. `applyBlockPatch` is pure and shared between host and webview.
