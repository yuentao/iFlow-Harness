## Responsibility
解析 CLI token limit，合并 profile/settings/overrides 并生成环境变量。
## Coupled files
src/acp/models-query.ts
## Contract
导出 token limit 类型、resolveTokensLimitLookupKey、cliTokensLimitEnv、readKernelTokensLimits、resolveCliTokensLimit。
## Invariants
kernel limits 缓存按 mtime/size 失效；仅正数 token limit 被采用。