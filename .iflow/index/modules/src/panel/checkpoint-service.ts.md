## Responsibility
Manages turn-level checkpoints, shadow-git snapshots, warning gates, index persistence, and retention.

## Coupled files
Imports shared/messages.js, src/acp/jsonrpc.js, and src/panel/checkpoints.js.

## Contract
Exports CheckpointService and CheckpointServiceDeps; owns ensureReady, captureTurn, retention, and restore helpers.

## Invariants
Never imports panel.ts; one shadow repo per session under storageUri/checkpoints; git timeouts mark partial turns.