## Responsibility
官方 QQBot 的 node 侧真实 transport 实现。提供 `createNodeQqBotTransport` 与 `createNodeQqBotMultipartPoster`，满足 `adapter.ts` 的 `QqBotTransport` / `QqBotSocket`。

## Coupled files
`src/qq/qqbot/protocol.ts`
`src/qq/qqbot/protocol-client.ts`
`src/qq/service.ts`

## Contract
导出 `QqBotHttpError`、`createNodeQqBotTransport`、`createNodeQqBotMultipartPoster` 及超时/响应体/待处理帧上限常量。默认 HTTP 超时 15s、最大响应 1MB、最大待处理帧 64。

## Invariants
依赖 `node:http`、`node:https` 与 `ws`。WebSocket 构造函数可经 `deps.WebSocketImpl` 注入。token 端点失败响应做专门诊断解析。响应体超过上限即中止。
