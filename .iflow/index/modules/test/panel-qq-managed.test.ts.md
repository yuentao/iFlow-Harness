# test/panel-qq-managed.test.ts

## Responsibility
Vitest suite for the QQ managed setup entry. Asserts the entry always uses the QQBot official QR scan path and that stop cleans up.

## Coupled files
`src/panel/panel.js`. `src/panel/qqbot-host.js` (QQBOT_APP_ID_SECRET_KEY). `src/qq/config.js` (QQ_SECRET_KEYS). `src/qq/settings-host.js`. `src/qq/qqbot/bind.js`. `shared/messages.js` (QR_DATA_URL_PREFIX, HostToWebview).

## Contract
No exports; suite registers via describe/it. makeIo returns in-memory settings, secrets map and writes log. Protocol callbacks are captured from QqBotQrProtocolLike.start.

## Invariants
No network and no spawn; QR frames are a fixed base64 PNG. Asserted messages are qqManagedStatus phases and qqStatus snapshots. Wait helpers settle qqStarting and bind promises.