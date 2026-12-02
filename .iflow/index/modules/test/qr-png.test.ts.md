## Responsibility
QR/PNG 编码器搬迁回归锁：encodeQrPng 与 renderQrPng 输出逐字节一致。
## Coupled files
`src/qq/qqbot/qr-png.ts`, `src/panel/qqbot-host.ts`, `shared/messages.ts`
## Contract
固定输入校验 sha256、长度、前后 64 字符、IHDR 宽度与 data URL 前缀。
## Invariants
golden 值来自搬迁前内联实现；不引入随机性。