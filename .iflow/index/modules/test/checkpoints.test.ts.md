## Responsibility
Vitest suite for checkpoint UI helpers and CheckpointManager: labels, upsert, prune, reanchor, retention, git capture.

## Coupled files
- src/panel/checkpoints.ts (CheckpointManager under test)
- shared/messages.ts (CheckpointUi type)

## Contract
Covers checkpoint UI helpers plus CheckpointManager capture, prune, size and root-resolution APIs.

## Invariants
Git-dependent cases skip when git is absent. Timeout is 30s. Temp dirs are removed after use.
