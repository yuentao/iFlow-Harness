## Responsibility
Owns host-side SessionState, applies protocol events through shared reducers, and pushes throttled snapshots.
## Coupled files
- src/panel/snapshot-builder.ts
- shared/session-state.ts
- shared/messages.ts
- src/acp/protocol.ts
## Contract
Exports SessionStore; delegates snapshot construction to `buildSnapshotMessage`; exposes prompt, approval, tool and session mutations.
## Invariants
Keeps one SessionState; uses shared reducer functions; throttles snapshot pushes and tracks toast ids.