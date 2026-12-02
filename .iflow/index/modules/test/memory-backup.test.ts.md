## Responsibility
Vitest coverage for memory backup creation, listing, pruning and reading.
## Coupled files
`src/memory/backup.js` supplies backup create/list/prune/read helpers.
## Contract
Asserts timestamped backup ids, on-demand directory creation, newest-first listing, pruning and missing-directory handling.
## Invariants
Backup content round-trips; listing filters by basename; prune keeps the requested newest count.