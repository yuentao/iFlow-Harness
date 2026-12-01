## Responsibility
纯 TypeScript QR 码 PNG 编码器；生成 data URL。
## Coupled files
无已确认的同仓库耦合文件。
## Contract
导出 encodeQrPng；内部实现 QR 版本 1-20、L 级纠错、RS 纠错、PNG 分块与 CRC32。
## Invariants
使用 node:zlib deflateSync；输出 data:image/png;base64；固定 4 倍像素与 4 模块静区；不依赖 vscode。