## Responsibility
Manages checkpoint labels, upserts, pruning, re-anchoring, serialization and retention.
## Coupled files
No coupled file confirmed from excerpts.
## Contract
Exports label constant, label/upsert/prune/reanchor helpers, index serialize/parse, and retention planner.
## Invariants
Labels use first normalized prompt line capped at 30 chars; invalid index JSON returns null; retention uses maxTurns.