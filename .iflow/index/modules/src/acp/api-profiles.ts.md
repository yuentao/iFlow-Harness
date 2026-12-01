## Responsibility
管理 `~/.iflow/settings.json` 中 `apiProfiles` 与 `currentApiProfile` 持久化及 `migrateKernelApiProfiles` 迁移。

## Coupled files
`src/acp/auth.ts` (`ProfileMap`)、`src/acp/cli-tokens-limit.ts` (`invalidateKernelTokensLimitsCache`)。

## Contract
导出 `readKernelApiProfiles`、`writeKernelApiProfile`、`deleteKernelApiProfile`、`setKernelActiveProfile`。

## Invariants
跳过缺失凭据三字段的条目；写操作原地更新三字段以保留 CLI 元数据，不覆盖无法解析的文件。