## Responsibility
验证远程接管时底部 `Composer` 收缩为“关闭接续”按钮的形态与解冻出口。

## Coupled files
依赖 `Composer`、`shared/messages`、`webview/src/store`、`webview/src/i18n`、`webview/src/components/ui`。

## Contract
mock `useChat`；覆盖 `remoteTakeover`、CSS 收缩类、建议栏与发送按钮。

## Invariants
不卸载 DOM，用 CSS 过渡收缩；jsdom 环境；仅接管态显示关闭接续。