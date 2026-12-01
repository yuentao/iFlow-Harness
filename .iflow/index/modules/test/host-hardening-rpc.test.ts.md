## Responsibility
Vitest coverage for inbound JSON-RPC reply chain and session restore hardening.

## Coupled files
src/acp/jsonrpc.js, src/panel/session-restore.js, src/panel/store.js.

## Contract
Mocks fs rm/readdir and super-store seams; exercises JsonRpcPeer, SessionRestoreService, SessionStore.

## Invariants
Uses vi.hoisted mocks; virtual paths; no real filesystem for orphan cleanup; M5/M6 cases.