## Responsibility
QQBot 扫码协议与绑定会话单测：HTTP 注入、加密、轮询、错误脱敏、上传请求构造。
## Coupled files
摘录未给出被导入源文件路径；覆盖 QqBotQrProtocol、QqBotBindSession。
## Contract
校验 QqBotQrProtocol、QqBotBindSession、createNodeCrypto、createNodeHttp、buildUploadRequest。
## Invariants
不连真实网关；secret 只作断言值；错误信息脱敏。