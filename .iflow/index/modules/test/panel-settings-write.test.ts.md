## Responsibility
回归锁住面板写入 `iflow.efficiencyMode` 与 `iflow.memoryMaintenanceEnabled` 两个设置。

## Coupled files
`src/panel/panel.ts`、`package.json`、`test/vscode-stub.js`

## Contract
假配置的 `update()` 拒绝未在 package.json 声明的键；断言写入落到 Global 且不走失败 toast 分支。

## Invariants
面板写出的每个键都必须在 package.json 声明；未注册键不调用 `update()`。