## Responsibility
node 侧真实 QQBot transport 单测：WebSocket 连接、HTTP POST、multipart 上传与错误路径。

## Coupled files
src/qq/qqbot/ws-transport.js、src/qq/qqbot/adapter.js

## Contract
覆盖 createNodeQqBotTransport 的 connect/post、超时与 maxResponseBytes、createNodeQqBotMultipartPoster 与 DEFAULT_QQBOT_HTTP_TIMEOUT_MS。

## Invariants
不起真实网关、不依赖 ws 是否安装；WebSocket 用注入假实现，HTTP 用本机临时 server；access token 不打印。