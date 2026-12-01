## Responsibility
QQBot 协议客户端与绑定会话单测：扫码协议、密钥加密、HTTP 传输与上传请求构造。

## Coupled files
摘要仅显示 vitest 导入；被测源模块路径未在摘要中给出，未确认。

## Contract
覆盖 QqBotQrProtocol 轮询、AES-256-GCM 密钥加密、createNodeHttp 响应上限、QqBotBindSession 与 buildUploadRequest。

## Invariants
错误信息须脱敏 appSecret；上传文件名中的引号与 CRLF 不得注入请求头。