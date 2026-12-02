## Responsibility
QQBot 官方路线在面板侧的行为锚点（M3-C）：钉住扫码成功后启动官方 service、stop 收干净的编排顺序。

## Coupled files
`src/panel/panel.ts` — 被测 ChatPanel。
`src/panel/qqbot-host.ts` — 凭据 secret key 常量。
`src/qq/qqbot/bind.ts` — QqBotQrProtocolLike、QqBotCredentials。
`src/qq/adapter/types.ts` — OutboundMessage。
`shared/messages.ts` — HostToWebview、QR_DATA_URL_PREFIX。

## Contract
协议不联网、adapter 不建连、QR 用固定 PNG 帧。断言 qqLoginQr 消息顺序与凭据写入。

## Invariants
扫码成功前先收到二维码消息。错误与日志通过 posted 消息断言。
