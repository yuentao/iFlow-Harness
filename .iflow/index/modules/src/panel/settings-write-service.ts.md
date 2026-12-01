## Responsibility
iflow.* 设置读写与待写暂存的完整生命周期：探测、暂存、重放、单键写入。

## Coupled files
导入 vscode 与 ../acp/jsonrpc.js 的 errorMessage；摘录未给出其他仓库路径。

## Contract
导出 SettingsWriteService 与 SettingsWriteServiceDeps；globalState 键为 iflow.pendingSettingsWrites。

## Invariants
只用 update(key,value,Global) 单键写入；失败 toast 保留真实原因；读取时暂存优先且用 hasOwnProperty。