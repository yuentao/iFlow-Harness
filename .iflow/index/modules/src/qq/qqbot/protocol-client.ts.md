## Responsibility
实现官方 QQBot 扫码绑定的 HTTP 创建、轮询与密钥解密协议客户端。

## Coupled files
src/qq/qqbot/bind.ts（通过 QqBotQrProtocolLike 结构兼容消费 QqBotQrProtocol）。

## Contract
导出 QqBotQrProtocol、createBindTask、pollBindResult、redactSecrets、createNodeHttp。

## Invariants
请求超时 10_000ms、响应上限 1MB、轮询间隔 2_000ms、TTL 60_000ms；redactSecrets 脱敏。