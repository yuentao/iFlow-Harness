## Responsibility
官方 QQBot 扫码绑定会话的纯逻辑实现。持有 `QqBotBindSession` 与 `QqBotCredentials`、`QrProgressPhase`、`QrSessionCallbacks`、`QqBotQrProtocolLike`、`QqBotBindDeps` 类型。

## Coupled files
`src/qq/qqbot/protocol-client.ts`
`src/qq/qqbot/qr-png.ts`
`src/qq/service.ts`
`src/qq/settings-host.ts`
`shared/messages.ts`

## Contract
导出 `QqBotBindSession`，通过注入的 `QqBotBindDeps` 调用 `protocol.start` 与 `renderQr`。回调 `onQr` / `onProgress` / `onSuccess` / `onFailure` 驱动展示与落盘。`normalizeCredentials` 要求 appId 与 appSecret 齐全。

## Invariants
本模块不 import vscode，也不直接 import SDK。`appSecret` 只经 `onSuccess` 传出，不写入类字段与日志。失败文案经脱敏抹掉 `appSecret` / `app_secret` 键值。二维码 data URL 复用 `shared/messages.ts` 的 `isQrDataUrl` 校验。
