## Responsibility
Regression tests for transcript write failures, restore reporting, and session pruning.

## Coupled files
Imports `src/panel/session-persistence.js`, `src/panel/session-restore.js`, and `shared/messages.js`.

## Contract
Mocks ENOSPC writes; checks failure reports, restore seed failure, prune protection, and tracker cap/TTL.

## Invariants
Write failures surface; failed seed writes skip success; failed/recent sessions are not pruned.