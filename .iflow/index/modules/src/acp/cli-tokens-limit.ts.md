## Responsibility
Resolves CLI token limits from settings, models, and kernel profile data.
## Coupled files
src/acp/api-profiles.ts invalidates this module's cache.
## Contract
Exports token-limit types, resolveTokensLimitLookupKey, cliTokensLimitEnv, invalidateKernelTokensLimitsCache.
## Invariants
Caches kernel limits; active profile/model determine limit; env set only for effective number.