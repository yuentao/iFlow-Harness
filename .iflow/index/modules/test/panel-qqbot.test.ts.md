# test/panel-qqbot.test.ts

## Responsibility
Panel-side behaviour anchors for the QQBot official route. Pins orchestration order: QR push, service start after scan success, clean stop.

## Coupled files
`src/panel/panel.js`. `src/panel/qqbot-host.js` (QQBOT_APP_ID_SECRET_KEY, QQBOT_USER_OPENID_SECRET_KEY). `src/qq/qqbot/bind.js` (QqBotQrProtocolLike, QqBotCredentials). `src/qq/config.js`. `src/qq/settings-host.js`. `shared/messages.js`. `src/qq/adapter/types.js`.

## Contract
No exports; suite registers via describe/it. Protocol callbacks are captured into protocolCbs; makeIo returns settings, secrets map and writes. QR frame is a fixed base64 PNG.

## Invariants
No network and adapter is not connected. qqLoginQr is posted before the login confirmation. qqGeneration guards against stale connect attempts; stop releases resources.