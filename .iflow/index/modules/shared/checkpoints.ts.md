## Responsibility
Manages checkpoint labels, index serialization, pruning, re-anchoring, and retention planning.
## Coupled files
CheckpointUi and normalizeUserPromptText imports.
## Contract
Exports label max 30, label builder, upsert/prune/reanchor, index serialize/parse, retention planner.
## Invariants
Label uses first normalized prompt line; index is JSON; retention keeps maxTurns; prune drops missing blocks.