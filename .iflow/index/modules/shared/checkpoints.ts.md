## Responsibility
Pure reducers and JSON index helpers for turn-level checkpoints anchored to user block ids.

## Coupled files
Coupled to the messages module for `CheckpointUi` and `normalizeUserPromptText`.

## Contract
Exports label/upsert/prune/reanchor helpers plus `CheckpointIndexFile`, JSON serialize/parse, and retention planning.

## Invariants
Reducers return new arrays; upsert is idempotent per `userBlockId`; pruning drops entries whose user block id is absent.