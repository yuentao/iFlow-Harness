## Responsibility
Reads and updates CLI settings, active endpoints, OAuth state, thinking rules, and model lists.

## Coupled files
Imported by src/acp/complete.ts and src/acp/internal-completion.ts.

## Contract
Exports settings path/update helpers, readActiveEndpoint, queryModelIds, and thinking rules.

## Invariants
Uses IFLOW_HOME or ~/.iflow; file replacement retries use ATOMIC_REPLACE_RETRY_DELAYS_MS.