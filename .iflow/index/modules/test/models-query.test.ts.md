## Responsibility
Tests for CLI settings writes, atomic replace retries, thinking rules and kernel/OAuth profile migration.

## Coupled files
Source paths are not shown in the excerpt; the file reads the CLI settings source and spawns child processes.

## Contract
Uses `updateCliSettings`, `renameWithRetrySync`, `ATOMIC_REPLACE_RETRY_DELAYS_MS`, `applyThinkingRules`, `mergeThinkingRulesIntoFile`, `migrateKernelApiProfiles`, `retireStaleOAuthCreds`.

## Invariants
Retry delay budget equals the sum of `ATOMIC_REPLACE_RETRY_DELAYS_MS`; Windows-only cases are skipped via `it.skipIf`.
