## Responsibility
Pins `SessionStore` snapshot/tail pushes and `applyBlockPatch` webview merge behavior.

## Coupled files
`test/store-snapshot.test.ts`, `../src/panel/store.js`, `../shared/messages.js`, `../shared/session-state.js`.

## Contract
Covers snapshots, block patches, tool reverts, toasts, mode filtering, user-message deletion, and restart carry-over.

## Invariants
Merged state follows version anchors and tail fingerprints; notifications keep expected wire order and state.