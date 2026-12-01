## Responsibility
纯本地二维码 PNG 编码器：自带 Reed-Solomon 纠错、掩码与 CRC32，输出 PNG data URL。

## Coupled files

## Contract
导出 encodeQrPng(content: string): string。

## Invariants
最大版本 20，纠错等级 L，像素缩放 4，静区 4 模块。每行首字节 filter type 为 0。