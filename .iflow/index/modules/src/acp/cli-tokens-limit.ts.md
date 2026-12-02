## Responsibility
解析 CLI 的 tokens limit，来源含模型覆盖、Kernel settings 与当前 profile，输出 `IFLOW_TOKENS_LIMIT` 环境变量。

## Coupled files
`src/acp/models-query.ts`
`src/acp/api-profiles.ts`

## Contract
`resolveCliTokensLimit` 按 lookup key 合并 overrides、settings 与 profile 限额；`invalidateKernelTokensLimitsCache` 清缓存。

## Invariants
`readKernelTokensLimits` 按 mtime/size 快照缓存。仅正值限额被采用。
