## Responsibility
验证 QQ Bot 扫码绑定会话的二维码、过期与成功回调。
## Coupled files
shared/messages.js
src/qq/qqbot/bind.js
## Contract
调用 QqBotBindSession.start，传入 QrSessionCallbacks，断言 onQr、onProgress、onSuccess、onFailure。
## Invariants
dataUrl 必须匹配 QR_DATA_URL_PREFIX；ttlMs 与取消信号生效；失败回调可重入。