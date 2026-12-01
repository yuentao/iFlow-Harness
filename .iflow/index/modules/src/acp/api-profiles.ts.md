## Responsibility
管理 Core 设置文件中的 API profile 持久化与迁移。
## Coupled files
`src/acp/auth.ts`、`src/acp/models-query.ts`、`src/acp/cli-tokens-limit.ts`
## Contract
导出 `readKernelApiProfiles`、`writeKernelApiProfile`、`deleteKernelApiProfile`、`migrateKernelApiProfiles` 与激活设置函数。
## Invariants
写入只改 `apiProfiles`/`currentApiProfile`；不可解析的既有文件不覆盖。