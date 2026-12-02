## Responsibility
纯 TypeScript 实现 QR 码矩阵构建与 PNG 图像编码，不依赖外部 QR 库。

## Coupled files
无外部仓库路径（仅使用 node:zlib 的 deflateSync）。

## Contract
导出 encodeQrPng(content: string): string。

## Invariants
最高 QR 版本 20；像素缩放 4、静默区 4 模块；采用 Reed-Solomon L 级纠错。