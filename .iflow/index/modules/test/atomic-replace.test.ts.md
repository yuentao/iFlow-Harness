## Responsibility
Tests `writeAtomic` replacement behavior, retry delays, temp naming, and concurrent writes.
## Coupled files
`src/memory/files`; `src/acp/models-query`; `test/atomic-replace.test.ts`.
## Contract
Uses vitest, child process file holds, and a pass-through `node:fs/promises` mock to observe temp paths.
## Invariants
Temp paths contain `iflow-harness-tmp`. Retries use `ATOMIC_REPLACE_RETRY_DELAYS_MS`. Failed writes leave no leftovers.