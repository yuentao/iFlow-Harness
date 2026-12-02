## Responsibility
Exercises settings-file writes, atomic replace retries and kernel API-profile migration in `shared/models-query`-style helpers.

## Coupled files
`src/acp/protocol.js` is not touched; tests spawn child processes and use `vi`.

## Contract
Covers `updateCliSettings`, `renameWithRetrySync`, `ATOMIC_REPLACE_RETRY_DELAYS_MS`, `applyThinkingRules`, `migrateKernelApiProfiles`, `retireStaleOAuthCreds` and `mergeThinkingRulesIntoFile`.

## Invariants
Writers retry inside the delay budget. Kernel profiles migrate once. Stale OAuth creds are archived, not dropped.
