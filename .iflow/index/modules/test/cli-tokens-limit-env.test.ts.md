## Responsibility
验证 CLI 上下文窗口五档权威链与 IFLOW_TOKENS_LIMIT 环境变量产出，全部使用显式 settingsPath。

## Coupled files
`src/acp/cli-tokens-limit.ts`、`shared/context-window.ts`

## Contract
覆盖 resolveCliTokensLimit、resolveSuperCliTokensLimit、resolveTokensLimitLookupKey、tokensLimitEnvFromSettings、cliTokensLimitEnv、superTokensLimitEnv 及 parseContextWindowOverrides。

## Invariants
beforeAll 将 IFLOW_HOME 指向临时目录，afterAll 还原并删除，不依赖开发机 ~/.iflow/settings.json。