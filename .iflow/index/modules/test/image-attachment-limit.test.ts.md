## Responsibility
验证图片附件 8MB 打开上限与 5MB 降级上限按原图字节计算。

## Coupled files
src/panel/panel.js、src/panel/attachments.js、test/vscode-stub.js。

## Contract
使用 ChatPanel、base64DecodedByteLength、setConfigOverrides；构造真实 base64 边界数据。

## Invariants
openImage 拒绝超过 8MB；挑选图超过 5MB 降级为文件附件；toast 口径为解码后字节。