## Responsibility
Tests writeAtomic replacement, retry delays, temp naming, and concurrent writes on Windows and POSIX.
## Coupled files
Depends on writeAtomic, retry-delay constants, Node filesystem/process APIs, and vitest.
## Contract
Mocks node:fs/promises to observe temp paths and spawns child processes to hold files open.
## Invariants
Temp names include a harness marker; retries use ATOMIC_REPLACE_RETRY_DELAYS_MS; failures leave no temp leftovers.