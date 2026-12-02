## Responsibility
在 jsdom 挂载真实 store 与 `SettingsModal`，验证 QQBot 窗口内扫码 UI 接线。

## Coupled files
`webview/src/store`、`webview/src/components/SettingsModal`、`shared/messages`。

## Contract
mock `acquireVsCodeApi`，发送 `qqLoginQr`、`qqManagedStatus`、`qqStatus`、`qqPendingUsers`、`qqUserAction`，断言按钮 postMessage 与二维码渲染。

## Invariants
两条宿主回执不被快照覆盖；二维码须过 `isQrDataUrl`；非法 SVG data URL 不进入 `<img>`。