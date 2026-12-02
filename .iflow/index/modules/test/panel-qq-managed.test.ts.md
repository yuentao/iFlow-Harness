## Responsibility
QQ 托管入口面板编排单测：验证托管恒走 QQBot 官方扫码，覆盖推二维码、扫码后写凭据建 adapter、三动作与停止收尾。

## Coupled files
`src/panel/panel.ts` — 被测 ChatPanel 与 PanelServices。
`src/panel/qqbot-host.ts` — QQBOT_APP_ID_SECRET_KEY。
`src/qq/config.ts` — QQ_SECRET_KEYS。
`src/qq/qqbot/bind.ts` — 协议类型。
`src/qq/settings-host.ts` — QqSettingsIo。
`shared/messages.ts` — HostToWebview / QR_DATA_URL_PREFIX。
`test/vscode-stub.ts` — setConfigOverrides。

## Contract
全程注入；不联网、不 spawn。使用临时 storageDir 与 makeIo 假实现。断言 qqManagedStatus 的 idle 阶段与 qqStatus 消息。

## Invariants
构造 ChatPanel 时注入 services.watchers 桩。二维码数据以 QR_DATA_URL_PREFIX 前缀的 data URL 断言。
