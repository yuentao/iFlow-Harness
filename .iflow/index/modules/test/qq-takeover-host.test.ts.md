## Responsibility
验证宿主侧底部“远程接续”开关：start 继续远程、stop 本地恢复并断开 QQ 注入。

## Coupled files
依赖 `../src/panel/panel.js`、`./vscode-stub.js`、`vscode` 类型与 Node 临时目录工具。

## Contract
覆盖 `injectQqMainTurn`、`sendPrompt`、`cancelAllQqMainInjections`、`waitForQqMainFree` 与接管报告归档。

## Invariants
仅已断开远程接管的会话拦截 QQ 注入；断开门不持久化；start 不设注入门、不取消注入。