## Responsibility
Tests checkpoint retention consistency and index persistence.
## Coupled files
src/panel/checkpoints.js, shared/checkpoints.js, shared/messages.js
## Contract
Exercises enforceCheckpointRetention, gcSession, and parseCheckpointIndex.
## Invariants
Uses checkpointMaxTurns and checkpointMaxSizeMB settings.