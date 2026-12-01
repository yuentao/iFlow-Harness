## Responsibility
Tests atomic file replacement and retry behavior.
## Coupled files
src/memory/files, src/acp/models-query
## Contract
Checks writeAtomic, temp leftovers, and ATOMIC_REPLACE_RETRY_DELAYS_MS.
## Invariants
Windows-specific cases are skipped outside win32.