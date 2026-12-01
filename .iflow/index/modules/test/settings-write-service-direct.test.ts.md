## Responsibility
直测 SettingsWriteService 并锁定 panel 薄委托接线。

## Coupled files
`src/panel/panel.js`、`src/panel/settings-write-service.js`。

## Contract
通过窄 deps 注入配置、globalState、toast、log；断言单键 update 与失败原因透传。

## Invariants
写盘只走 `getConfiguration("iflow").update(key, value, Global)`；不整文件写回。