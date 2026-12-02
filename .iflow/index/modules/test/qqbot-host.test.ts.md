## Responsibility
纯逻辑单测锚点（M3-C），覆盖 QQBot 分流、setEventCallback 接缝、扫码回调到 webview 消息映射、凭据落盘与内联 QR PNG 渲染；不打网络、不 spawn、不 import vscode。

## Coupled files
`src/panel/qqbot-host.js` 是被测导出源。`src/qq/config.js` 提供 `QQ_SECRET_KEYS`，`src/qq/adapter/types.js` 提供 `InboundMessage`/`OutboundMessage`，`src/qq/qqbot/bind.js` 提供 `QqBotQrProtocolLike`/`QqBotCredentials`，`shared/messages.js` 提供 `isQrDataUrl`/`QR_DATA_URL_PREFIX`。

## Contract
导入 `createQqChannelDispatch`、`deliverViaQqBotAdapter`、`createQqBotBindRuntime`、`readQqBotCredentials`、`storeQqBotCredentials`、`renderQrPng`、`sanitizeQrLoginMessage`、`qrReadyMessage`、`qrProgressMessage`、`qrFailureMessage`、`buildConfirmedQrMessage`。断言遗留 `adapter: "legacy"` 也恒走官方 QQBot 分支。

## Invariants
任意 `config.adapter` 值都不改变分流结果，`kind` 恒为 `qqbot`。QR 登录消息只接受 `data:image/...` 形式的二维码；非法 URL 被 `sanitizeQrLoginMessage` 拒绝。宿主编排不得触网或加载 vscode。
