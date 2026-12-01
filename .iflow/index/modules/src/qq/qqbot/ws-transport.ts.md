## Responsibility
官方 QQBot 的 Node transport；实现 QqBotTransport/QqBotSocket 的 HTTP、WebSocket 与 multipart 上传。
## Coupled files
adapter 模块（QqBotTransport/QqBotSocket 类型契约）。
## Contract
导出 createNodeQqBotTransport、createNodeQqBotMultipartPoster、QqBotHttpError、NodeQqBotTransportDeps、QqBotMultipartPoster、NodeQqBotMultipartDeps 及超时常量。
## Invariants
默认 HTTP 超时 15s、响应上限 1MB、待处理帧上限 64；token 端点错误体特殊解析；WebSocket 关闭前缓冲帧。