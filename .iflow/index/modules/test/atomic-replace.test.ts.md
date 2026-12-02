## Responsibility
Tests `writeAtomic` from `src/memory/files` for atomic replacement, Windows EPERM retries and temp-file cleanup.

## Coupled files
- `src/memory/files.ts`
- `src/acp/models-query.ts`

## Contract
Mocks `node:fs/promises` to observe temp paths. Spawns a child process to hold a file open. Uses `ATOMIC_REPLACE_RETRY_DELAYS_MS`.

## Invariants
Temp names contain `iflow-harness-tmp`. Concurrent writes use pid+seq unique temp names. Failure paths remove temp files.