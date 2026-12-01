## Responsibility
解析并缓存内核配置中的 tokens limit，生成 `IFLOW_TOKENS_LIMIT` 环境变量。

## Coupled files
`src/acp/api-profiles.ts` (调用 `invalidateKernelTokensLimitsCache`)。

## Contract
导出 resolveCliTokensLimit、resolveSuperCliTokensLimit、readKernelTokensLimits 与 invalidateKernelTokensLimitsCache。

## Invariants
`readKernelTokensLimits` 按文件 `mtimeMs` 与 `size` 缓存快照；`src/acp/api-profiles.ts` 写入后调用缓存失效函数。