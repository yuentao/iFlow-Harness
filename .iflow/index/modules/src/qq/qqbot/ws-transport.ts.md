## Responsibility
QQBot 的 node 侧真实 transport：HTTP 请求、WebSocket 包装与 multipart 上传实现。

## Coupled files

## Contract
导出 NodeQqBotTransportDeps、DEFAULT_QQBOT_HTTP_TIMEOUT_MS、DEFAULT_QQBOT_MAX_RESPONSE_BYTES、DEFAULT_QQBOT_MAX_PENDING_FRAMES、QqBotHttpError、createNodeQqBotTransport、QqBotMultipartPoster、createNodeQqBotMultipartPoster。

## Invariants
默认 HTTP 超时 15s，响应上限 1MB，待处理帧上限 64。HTTP 失败诊断正文截断到 200 字符。