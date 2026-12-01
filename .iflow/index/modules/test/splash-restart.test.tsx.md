## Responsibility
验证启动屏「重启内核」按钮在 30s 阈值后出现，点击发送 restartCli，connectEpoch 重置计时。

## Coupled files
导入 `react`、`react-dom/client`、`vitest`、`webview/src/App`、`shared/messages`；mock `webview/src/store` 与 `webview/src/i18n`。

## Contract
覆盖 connecting 状态、按钮阈值、点击动作、epoch 重新锚定与提示文案。

## Invariants
未达阈值不显示按钮；重启后秒数与耐心提示消失，提示改为「正在重新启动内核 …」。