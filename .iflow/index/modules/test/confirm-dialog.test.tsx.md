## Responsibility
回归 ConfirmDialog 只能由显式按钮关闭。

## Coupled files
`webview/src/components/ui`、`webview/src/i18n`。

## Contract
createRoot 渲染 ConfirmDialog；用 .auth-backdrop 与按钮文本定位节点。

## Invariants
遮罩 mousedown、ESC、头部 X 不触发 onCancel；「取消」按钮仍可用。