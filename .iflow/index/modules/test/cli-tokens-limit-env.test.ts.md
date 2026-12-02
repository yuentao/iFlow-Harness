## Responsibility
Verifies CLI context-window authority resolution and `IFLOW_TOKENS_LIMIT` env production from settings and profiles.

## Coupled files
`src/acp/cli-tokens-limit.ts`, `shared/context-window.ts`

## Contract
Tests `parseContextWindowOverrides`, `resolveCliTokensLimit`, and `tokensLimitEnvFromSettings`.

## Invariants
Uses explicit temp `settingsPath` and temp `IFLOW_HOME`; restores env and removes temp dir; no dev-machine settings.