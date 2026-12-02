## Responsibility
Tests shared turn-change collection: nested records, repeated files, chained diffs, basename splitting, and turn boundaries.
## Coupled files
Imports `shared/turn-changes`, `shared/messages`, and `vitest`.
## Contract
Covers `collectTurnChanges`, `collectTurnToolBlocks`, `canReviewTurn`, `isLatestTurn`, and `turnsWithChanges`.
## Invariants
Repeated same-path edits aggregate with net additions/deletions and retain safe undo eligibility.