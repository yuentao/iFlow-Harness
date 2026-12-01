## Responsibility
`iflow.*` 设置读写、待写入暂存与窗口重载后重放。

## Coupled files
无直接文件耦合记录；配置与 globalState 通过依赖注入读取。

## Contract
导出 `SettingsWriteService`、`SettingsWriteServiceDeps`；配置更新走 `getConfiguration` 的单键 `update`。

## Invariants
仅单键写入；失败 toast 保留真实原因；未注册键暂存于 globalState。