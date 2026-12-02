## Responsibility
QR/PNG 编码器从 `qqbot-host` 抽离后的回归锁：断言新纯函数 `encodeQrPng` 与搬迁前内联实现逐字节一致。

## Coupled files
`src/qq/qqbot/qr-png.js` 提供 `encodeQrPng`，`src/panel/qqbot-host.js` 提供宿主薄包装 `renderQrPng`，`shared/messages.js` 提供 `QR_DATA_URL_PREFIX`/`isQrDataUrl`。

## Contract
对 `GOLDEN` 固定输入比较 sha256、总长度、Base64 段长度、头尾片段，并从 IHDR 读出 width 像素边长；宿主的 `renderQrPng` 必须复用同一实现。

## Invariants
golden 值来自搬迁前实测基线。输出必须是 `data:image/png;base64,` 前缀的合法 data URL。
