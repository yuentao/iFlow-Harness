## Responsibility
面板自有 `iflow.*` 配置读写与未注册键的待写入暂存、窗口重载后重放。

## Coupled files
`src/acp/jsonrpc.js`、`src/panel/panel.ts`

## Contract
导出 `SettingsWriteService` 与 `SettingsWriteServiceDeps`；写入使用 `getConfiguration("iflow").update(key, value, ConfigurationTarget.Global)`。

## Invariants
单键合并写入，无整文件读写；失败提示携带真实 reject 原因；暂存存于 globalState 而非磁盘；不导入 `panel.ts`。