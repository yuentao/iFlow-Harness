## Responsibility
回归 ConfirmDialog 默认只能由显式按钮关闭：遮罩 mousedown、ESC、头部 X 不触发 onCancel。

## Coupled files
webview/src/components/ui。

## Contract
render ConfirmDialog；断言 onCancel 仅由取消按钮触发。

## Invariants
取消按钮始终可用；静默关闭不触发 onCancel；显式取消触发一次。