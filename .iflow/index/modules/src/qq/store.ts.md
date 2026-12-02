## Responsibility
Atomic on-disk QQ task store: per-task JSON files, versioned `index.json`, event log, bindings, prune and rebuild.

## Coupled files
Uses `node:crypto` (`createHash`, `randomBytes`); other module paths are not present in the outline.

## Contract
Exports `QqTaskStore`, `qqTaskFileName`, `DEFAULT_TERMINAL_STATUSES`, and types `QqTaskRecord`, `QqTaskIndexEntry`.

## Invariants
Writes go through temp-file rename; per-key and index operations are serialized by promise chains.