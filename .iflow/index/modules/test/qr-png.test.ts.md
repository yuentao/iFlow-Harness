## Responsibility
QR/PNG 编码器回归锁：比对 encodeQrPng 与搬迁前内联实现的 sha256、长度与首尾片段。

## Coupled files
src/qq/qqbot/qr-png.ts
src/panel/qqbot-host.ts
shared/messages.ts

## Contract
golden 值在搬迁前实跑固化；断言 data URL 以 QR_DATA_URL_PREFIX 开头，宽度从 IHDR 读出。

## Invariants
固定输入的 sha256 必须与 golden 一致；宿主薄包装走同一 encodeQrPng 实现。
