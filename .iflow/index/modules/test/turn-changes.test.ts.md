## Responsibility
Unit tests for shared turn-change collectors, reviewability, latest-turn, and turns-with-changes helpers.

## Coupled files
shared/turn-changes.ts, shared/messages.ts

## Contract
Covers nested records, repeated files, next-user boundary, chained diffs, same-basename splitting, undo safety.

## Invariants
Records preserve order/status/flags; missing user block yields empty; basename-only identity stays undoable when safe.