## Responsibility
QR/PNG 编码器搬迁回归锁：断言 encodeQrPng 与搬迁前内联实现逐字节一致。

## Coupled files
shared/messages.js、src/qq/qqbot/qr-png.js、src/panel/qqbot-host.js

## Contract
对三组固定输入校验 sha256、字节长度、base64 长度、首尾片段与 IHDR 宽度；校验 isQrDataUrl 与 QR_DATA_URL_PREFIX。

## Invariants
golden 值在搬迁前由旧 renderQrPng 实跑固化；宿主薄包装 renderQrPng 走同一实现。