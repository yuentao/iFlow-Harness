## Responsibility
Manages per-session shadow Git repositories for turn checkpoints.

## Coupled files
src/panel/checkpoint-service.ts

## Contract
Exports CheckpointLog and CheckpointManager.

## Invariants
Uses refs/iflow/live; git calls time out at GIT_TIMEOUT_MS.