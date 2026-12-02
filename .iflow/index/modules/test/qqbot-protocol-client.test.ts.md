## Responsibility
QQBot 扫码协议与传输层的单元测试，覆盖 Http 抽象、crypto 注入、QR 渲染回调、bind session 与响应体上限。

## Coupled files
被测实现位于 `src/qq/qqbot/` 下的协议客户端、bind session、node http 与上传构建模块；本测试只注入假 Http、假 crypto 与假 renderQr。

## Contract
构造 `QqBotQrProtocol`、`QqBotBindSession`、`createNodeHttp`、`buildUploadRequest`、`createNodeCrypto`、`createNodeQqBotMultipartPoster` 等并断言 retcode 分支、GCM 解密、响应字节上限、multipart 头转义与错误信息脱敏。

## Invariants
测试不发真实网络请求，HTTP 请求经注入的 `request` 假实现。密钥与 appSecret 值不得出现在错误文本中。未知或过期 retcode 必须产生失败回调。
