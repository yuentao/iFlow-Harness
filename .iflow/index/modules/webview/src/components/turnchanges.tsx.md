## Responsibility
Inline turn-change summary card with file rows and line totals.

## Coupled files
No confirmed coupled file.

## Contract
Exports memoized TurnChanges component; props are sessionId and userBlockId.

## Invariants
Host aggregates counts. Row opens file. Atomic selectors avoid whole-state re-renders. Rollback: files, conversation, both.