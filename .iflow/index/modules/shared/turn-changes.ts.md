## Responsibility
Collects turn-scoped tool changes and groups file diffs for UI.
## Coupled files
No coupled files confirmed from excerpts.
## Contract
Exports turnChangeKey, turnsWithChanges, collectTurnToolBlocks, collectTurnChanges, isLatestTurn.
## Invariants
Groups diffs by file; sums additions/deletions; latest turn uses block order.