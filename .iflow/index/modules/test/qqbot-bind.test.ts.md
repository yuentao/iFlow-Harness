## Responsibility
覆盖 QQ Bot 扫码绑定会话的 QR 渲染、回调、失败重试与取消。

## Coupled files
`src/qq/qqbot/bind.ts`
`shared/messages.ts`

## Contract
`QqBotBindSession.start` 校验 dataUrl 前缀并下发过期时间；`onSuccess` 得归一凭据；失败回调多次可重试。

## Invariants
`displayQrCodeToConsole` 为 false。QR data URL 校验 base64 长度与填充。
