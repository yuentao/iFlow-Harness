## Responsibility
官方 QQBot 扫码绑定协议的 HTTP 客户端实现。定义绑定任务创建与结果轮询的端点常量、HTTP/Crypto 抽象，并导出 `QqBotQrProtocol` 类。

## Coupled files
`src/qq/qqbot/bind.ts`
`src/qq/qqbot/ws-transport.ts`
`src/qq/service.ts`

## Contract
导出 `CREATE_BIND_TASK_URL`、`POLL_BIND_RESULT_URL`、`CONNECT_URL_BASE` 及超时/轮询/TTL 常量。导出 `redactSecrets`、`createNodeHttp`、`createNodeCrypto`、`generateBindKey`、`decryptBotSecret`、`buildConnectUrl`、`createBindTask`、`pollBindResult` 与 `QqBotQrProtocol` 类。状态码常量覆盖 continue/completed/expired。

## Invariants
网络与加密通过 `QqBotHttp` / `QqBotCrypto` 注入，默认实现走 node http 与 crypto。响应体大小与请求超时受常量上限约束。`redactSecrets` 处理形如 `app_secret=` 的串。
