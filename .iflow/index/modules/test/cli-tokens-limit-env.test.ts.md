## Responsibility
Verifies the five-tier tokens-limit authority chain and the IFLOW_TOKENS_LIMIT env produced for the CLI.

## Coupled files
- src/acp/cli-tokens-limit.ts (resolvers and env builders)
- shared/context-window.ts (parseContextWindowOverrides)

## Contract
Covers resolveCliTokensLimit, resolveSuperCliTokensLimit, tokensLimitEnvFromSettings, cliTokensLimitEnv, lookup-key resolution.

## Invariants
IFLOW_HOME points at a temp dir in beforeAll and is restored after. Every case passes an explicit settingsPath.
