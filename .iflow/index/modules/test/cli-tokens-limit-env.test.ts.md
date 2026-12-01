## Responsibility
验证 CLI tokens limit 五档解析与 IFLOW_TOKENS_LIMIT 环境变量产出。

## Coupled files
依赖 vitest 与 node 内置模块；覆盖上下文窗口解析和 CLI tokens limit 模块。

## Contract
覆盖 parseContextWindowOverrides、resolveCliTokensLimit、resolveSuperCliTokensLimit、tokensLimitEnvFromSettings。

## Invariants
使用显式 settingsPath 与临时 IFLOW_HOME；不依赖开发机 ~/.iflow/settings.json；用户 override 优先。