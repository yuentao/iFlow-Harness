## Responsibility
Unit tests for shared/turn-changes.js: record collection, aggregation, undo eligibility, latest-turn review.
## Coupled files
Imports shared/turn-changes.js and shared/messages.js.
## Contract
Covers collectTurnChanges, collectTurnToolBlocks, canReviewTurn, isLatestTurn, turnsWithChanges.
## Invariants
Preserves nested record order; keeps repeated files; stops at next top-level user; handles basename-only paths.