## Responsibility
验证图片附件两个上限按原图字节数计算，覆盖打开拒绝与挑选降级路径。
## Coupled files
依赖 `ChatPanel`、`base64DecodedByteLength`、vscode stub 与真实 base64 造数；使用 `fs`/`os` 临时存储。
## Contract
断言超过 8MB 原图的 openImage 被拒；超过 5MB 的挑选图片降级为文件附件；6.2MB 原图按 base64 换算后可通过。
## Invariants
上限比较使用解码后原图字节数而非 base64 字符串长度；提示文案与实际限制一致；测试使用真实 base64 编码构造边界数据。