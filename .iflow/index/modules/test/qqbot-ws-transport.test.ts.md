## Responsibility
node 侧 QQBot transport 单测：WebSocket 注入、HTTP 本机临时 server、超时、响应体上限、multipart 上传。

## Coupled files
src/qq/qqbot/ws-transport.ts
src/qq/qqbot/adapter.ts

## Contract
WebSocket 用注入的假实现，HTTP 走本机临时 server；access token 只作断言值，不打印日志。

## Invariants
超过 maxResponseBytes 的响应体须报错；连接超时须以错误结束 pending。
