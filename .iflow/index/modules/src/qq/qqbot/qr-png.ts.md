## Responsibility
无外部二维码依赖的 QR 码 PNG 编码器。实现 Reed-Solomon 纠错、位矩阵构造与 PNG 分块输出。

## Coupled files
`src/qq/qqbot/bind.ts`
`src/qq/qqbot/protocol-client.ts`
`src/qq/service.ts`

## Contract
导出 `encodeQrPng(content: string): string`，返回可直接嵌入的 PNG data URL。使用纠错等级 L、最大版本 20、像素缩放 4 与静区 4。

## Invariants
仅依赖 `node:zlib` 的 `deflateSync`。输出为 base64 PNG data URL，满足 `shared/messages.ts` 的 `isQrDataUrl` 校验。
