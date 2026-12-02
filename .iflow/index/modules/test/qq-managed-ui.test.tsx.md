## Responsibility
QQBot 窗口内扫码的 UI 接线：真实 store 挂设置弹窗，验证宿主回执被收下、按钮 post 正确消息、二维码过护栏后才渲染。

## Coupled files
`webview/src/store`、`webview/src/components/SettingsModal`、`shared/messages`

## Contract
jsdom 环境仅 mock `acquireVsCodeApi`；使用 `useChat`、`SettingsModal`、`isQrDataUrl`、`pickQqSettingsUi`、`initialSessionState`。

## Invariants
`qqLoginQr` 与 `qqManagedStatus` 不被快照覆盖。SVG data URL 永不进入 `<img src>`。