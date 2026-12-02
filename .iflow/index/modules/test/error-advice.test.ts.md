## Responsibility
Tests `classifyErrorAdvice` routing of CLI, auth, model, network, rate-limit, and overflow errors.

## Coupled files
`shared/error-advice`, `vitest`.

## Contract
Asserts advice kind/tab for CLI-missing, ENOENT, 401/403, key/balance, delisted model, transport, 429, and overflow.

## Invariants
Rate limit/overflow rank above generic buckets; network has no settings tab; unknown messages return null.