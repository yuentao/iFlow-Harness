## Responsibility
Regression tests for checkpoint index and transcript persistence ordering, serialization and temp-file uniqueness.

## Coupled files
- `src/panel/checkpoint-service.ts`
- `src/panel/session-persistence.ts`
- `src/panel/checkpoints.ts`
- `shared/checkpoints.ts`
- `shared/messages.ts`

## Contract
Uses `CheckpointService`, `SessionPersistenceService`, `TranscriptWriteFailureTracker`. Spies on `CheckpointManager.prototype.gcSession`. Reads `parseCheckpointIndex`.

## Invariants
Index write failure skips gc. New index is written before gc. All index writes share one serial chain. Concurrent writes to one target use pid+seq unique temp names. Fire-and-forget calls leave no unhandled rejection.