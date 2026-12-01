## Responsibility
QQ 托管入口的面板编排单测：验证托管恒走 QQBot 官方扫码，推二维码、写官方凭据、建 adapter，三动作与停止收尾都收干净。

## Coupled files
依赖 `src/panel/panel.js` 的 ChatPanel 与 PanelServices、`src/panel/qqbot-host.js` 的 QQBOT_APP_ID_SECRET_KEY、`shared/messages.js` 的 QR_DATA_URL_PREFIX、`test/vscode-stub.js`。

## Contract
构造 ChatPanel 并注入 storageDir 与 PanelServices；断言 qqManagedStatus 的 idle 相位与 qqStatus 消息序列。

## Invariants
全程注入，不联网、不 spawn；storageDir 由 os.tmpdir 创建；handleQqManagedSetup 与 sendToast 被打桩。