## Responsibility
Pure reducers and index helpers for turn-level checkpoints anchored to user block ids.

## Coupled files
shared/messages.ts.

## Contract
Exports label, upsert, prune, reanchor, serialize, parse, retention helpers, and CheckpointIndexFile.

## Invariants
Checkpoints are idempotent per userBlockId; reducers return new arrays; index uses temp-write plus rename.