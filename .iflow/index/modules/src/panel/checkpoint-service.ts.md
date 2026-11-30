## Responsibility
Bridges session state with checkpoint capture, retention, and restore UI.

## Coupled files
src/panel/checkpoints.ts

## Contract
Exports CheckpointServiceDeps and CheckpointService.

## Invariants
Checkpoint root defaults to storageDir/checkpoints; retention honors checkpointMaxTurns and checkpointMaxSizeMB.