## Responsibility
覆盖残留清空确认框的 webview 闭环：收到 `superResidueConfirm` 后弹框并回传一次处置。

## Coupled files
`webview/src/components/SuperResidueConfirmDialog.tsx`、`webview/src/store.ts`。

## Contract
`applyHostMessage` 处理请求；点确认或取消时只回传一次 `respondSuperResidueConfirm` 并关闭弹框。文案原样展示，不改写不重新翻译。

## Invariants
`acquireVsCodeApi` 在 store 模块求值时读取，测试用 `vi.hoisted` 在导入前注入桩捕获消息。