## Responsibility
jsdom 覆盖残留清空确认框闭环：收到 superResidueConfirm 后用消息内文案弹框，确认/取消各回传一次并关闭。

## Coupled files
`webview/src/components/SuperResidueConfirmDialog.tsx`、`webview/src/store.ts`

## Contract
导入前用 vi.hoisted 注入 acquireVsCodeApi 桩捕获 postMessage；用 applyHostMessage 投递请求，再按按钮文本点击。

## Invariants
文案原样使用 host 下发的字符串，不改写不重译；确认与取消都只回传一次 respondSuperResidueConfirm。
