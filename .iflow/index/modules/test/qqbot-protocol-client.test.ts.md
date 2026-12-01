## Responsibility
QqBotQrProtocol 单测：创建与轮询绑定任务、二维码渲染回调、retcode 错误分支、密钥加解密。

## Coupled files
src/qq/qqbot/bind.ts

## Contract
注入 http/crypto/renderQr；超时、响应体上限、上传请求构造均在测试内断言，不打真实网关。

## Invariants
错误信息中的 appSecret 值须被脱敏；上传文件名中的引号与 CRLF 须被转义。
