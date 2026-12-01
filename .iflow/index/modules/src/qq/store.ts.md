## Responsibility
Persist QQ task records, index metadata, event logs, bindings, and prune/rebuild results.
## Coupled files
No coupled repository files confirmed from excerpt.
## Contract
Exports QqTaskStore, task/index types, qqTaskFileName, DEFAULT_TERMINAL_STATUSES.
## Invariants
Writes JSON atomically via temporary files; index version is 1.