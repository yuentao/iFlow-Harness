## Responsibility
Persists QQ task records, an `index.json` catalogue, event logs and bindings on disk for the QQ channel, with atomic writes.

## Coupled files
`src/qq/wiring.ts`, `shared/super-status.js`, `src/qq/config.ts`

## Contract
Exports `QqTaskStore` plus interfaces `QqTaskRecord`, `QqTaskIndexEntry`, `QqTaskListOptions`, `QqTaskEvent`, `QqBindings`, `QqRebuildIndexResult`, `QqPruneResult`. Exports `qqTaskFileName` and `DEFAULT_TERMINAL_STATUSES`.

## Invariants
Index version constant is 1 in `INDEX_FILE`. Writes go through temporaries and per-key / per-index promise chains. Task ids are sanitised and hash-suffixed by `qqTaskFileName`.