## Responsibility
M3-B：node 侧真实 QQBot transport 的单测，覆盖 WebSocket 连接、心跳、HTTP POST 与 multipart 上传。

## Coupled files
被测源为 `src/qq/qqbot/ws-transport.js`；`src/qq/qqbot/adapter.js` 提供 `QqBotSocket` 类型。测试以注入的假 WebSocket 与本机临时 http server 替代真实网关。

## Contract
覆盖 `createNodeQqBotTransport` 的 connect/close/post 行为、`createNodeQqBotMultipartPoster` 上传、`DEFAULT_QQBOT_HTTP_TIMEOUT_MS` 超时与 `maxResponseBytes` 截断，并断言请求头与请求体捕获。

## Invariants
不起真实网关，也不依赖 ws 是否安装。access token 只作断言值，不写入日志。HTTP 响应上限与超时选项必须生效。
