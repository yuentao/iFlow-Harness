## Responsibility
验证 QQ Bot 扫码绑定会话；二维码校验、TTL、取消与回调流程。
## Coupled files
shared/messages.js、src/qq/qqbot/bind.js。
## Contract
使用 QqBotBindSession；mock startQrConnect/renderQr；检查 onQr/onSuccess/onFailure。
## Invariants
合法 PNG data URL 前缀来自 QR_DATA_URL_PREFIX；使用 now/ttlMs 控制过期。