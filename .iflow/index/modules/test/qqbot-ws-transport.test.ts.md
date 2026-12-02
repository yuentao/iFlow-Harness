## Responsibility
M3-B：node 侧真实 QQBot transport 单测，使用注入假 WebSocket 与本机 HTTP server。
## Coupled files
`src/qq/qqbot/ws-transport.ts`, `src/qq/qqbot/adapter.ts`
## Contract
覆盖 createNodeQqBotTransport、createNodeQqBotMultipartPoster、DEFAULT_QQBOT_HTTP_TIMEOUT_MS。
## Invariants
不起真实网关；access token 仅作断言值，不打印日志。