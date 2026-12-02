## Responsibility
Kernel 侧 API profile 持久化：读写 Core 用户设置文件中的 `apiProfiles` 与 `currentApiProfile`。

## Coupled files
`./auth.js`（`ProfileMap`）、`./models-query.js`（`readCliSettings`、`updateCliSettings`、`settingsFilePath`）、`./cli-tokens-limit.js`。

## Contract
导出 `readKernelApiProfiles`、`writeKernelApiProfile`、`deleteKernelApiProfile`、`setKernelActiveProfile`、`migrateKernelApiProfiles`。

## Invariants
写操作只改 `apiProfiles`/`currentApiProfile`，保留 CLI 元数据字段。已存在但不可解析的文件不被覆盖。缺任一凭据字段的条目跳过，不臆造。
