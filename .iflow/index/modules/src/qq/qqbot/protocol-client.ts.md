## Responsibility
官方 QQBot 扫码协议客户端；创建绑定任务、轮询结果、解密 secret、构造连接 URL。
## Coupled files
src/qq/qqbot/bind.ts（QqBotQrProtocol 结构契约）。
## Contract
导出 QqBotQrProtocol、createBindTask、pollBindResult、buildConnectUrl、generateBindKey、decryptBotSecret、createNodeHttp、createNodeCrypto、redactSecrets 及常量。
## Invariants
默认请求超时 10s、响应上限 1MB、轮询间隔 2s、二维码 TTL 60s、最多失败 10 次；secret 需脱敏。