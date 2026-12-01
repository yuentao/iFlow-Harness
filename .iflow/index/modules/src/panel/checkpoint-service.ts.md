## Responsibility
Coordinates session checkpoints, retention and checkpoint UI state.
## Coupled files
`src/panel/checkpoints.ts` for `CheckpointManager`.
## Contract
Exports `CheckpointServiceDeps` and `CheckpointService`.
## Invariants
Checkpoint root, file-size and retention limits come from panel settings.