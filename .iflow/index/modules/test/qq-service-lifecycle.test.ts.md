## Responsibility
Tests QQ restart recovery, task projections, retention pruning, worktree paths and remote policy behavior.
## Coupled files
Imports `./qq-service.fixtures.js`, `../src/qq/service.js`, `../shared/qq-task.js`.
## Contract
Uses makeService, inbound, SEED_BASE, seedTask, waitFor, lastTask; QQ_DEFAULT_RETENTION_DAYS; shortTaskId.
## Invariants
start marks non-terminal tasks failed(host_restarted); listTasks sorts updatedAt desc; retention controls prune.