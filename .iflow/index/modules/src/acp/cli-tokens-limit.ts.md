## Responsibility
解析 CLI token limit 来源、缓存与 env 映射。
## Coupled files
`src/acp/models-query.ts`
## Contract
导出 `resolveCliTokensLimit`、`resolveSuperCliTokensLimit`、`tokensLimitEnvFromSettings` 与缓存失效函数。
## Invariants
缓存按 settings 文件 mtime/size 失效；profile 限制优先于全局设置。