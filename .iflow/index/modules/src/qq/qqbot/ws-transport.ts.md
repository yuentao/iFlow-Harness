## Responsibility
QQBot Node 侧 HTTP/HTTPS、WebSocket 与 multipart 传输适配器实现。

## Coupled files
未在输入文件树中列出完整耦合路径（导入同目录 adapter 的 QqBotTransport 等类型）。

## Contract
导出 createNodeQqBotTransport、createNodeQqBotMultipartPoster、QqBotHttpError。

## Invariants
默认 HTTP 超时 15_000ms、响应上限 1MB、待处理帧上限 64；支持注入 WebSocketImpl。