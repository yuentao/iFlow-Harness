# test/confirm-dialog.test.tsx

## Responsibility
ConfirmDialog 回归测试：遮罩 mousedown、ESC、头部 X 不触发 `onCancel`，仅显式「取消」按钮可用。

## Coupled files
`webview/src/components/ui.tsx`

## Contract
渲染 `<ConfirmDialog title message cancelLabel onCancel />`；`backdrop()`、`buttonByText()` 定位节点；`onCancel` 为 `vi.fn`。

## Invariants
`vi.hoisted` 注入 `acquireVsCodeApi`；mock i18n 为恒等 `t`；需 jsdom 与 act 环境。
