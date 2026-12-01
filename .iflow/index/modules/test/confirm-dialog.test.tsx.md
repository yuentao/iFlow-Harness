## Responsibility
回归 ConfirmDialog 只能由显式按钮关闭。

## Coupled files

## Contract
渲染 ConfirmDialog；模拟遮罩 mousedown、ESC、头部 X 与取消按钮。

## Invariants
遮罩/ESC/头部 X 不触发 onCancel；取消按钮必须可用。