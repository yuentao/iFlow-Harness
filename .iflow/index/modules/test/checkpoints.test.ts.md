## Responsibility
Tests checkpoint UI/index helpers and `CheckpointManager` capture, prune, size, root, and persistence behavior.

## Coupled files
`src/panel/checkpoints.ts`, `shared/messages.ts`

## Contract
Exercises `upsertCheckpoint`, `pruneCheckpointsForBlocks`, `parseCheckpointIndex`, `captureTurn`, `pruneToKeptShas`.

## Invariants
Real-git tests are gated by `gitAvailable` with a 30s timeout; temp dirs hold work and store data.