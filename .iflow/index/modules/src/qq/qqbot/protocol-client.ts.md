## Responsibility
QQBot 扫码绑定协议客户端：创建绑定任务、轮询结果、解密 bot secret、拼装连接 URL。

## Coupled files
- `src/qq/qqbot/bind.ts` — bind 层以 QqBotQrProtocolLike 结构对接本文件的 QqBotQrProtocol。

## Contract
导出 CREATE_BIND_TASK_URL、POLL_BIND_RESULT_URL、CONNECT_URL_BASE、redactSecrets、createNodeHttp、createNodeCrypto、generateBindKey、decryptBotSecret、buildConnectUrl、createBindTask、pollBindResult、QqBotQrProtocol。

## Invariants
默认请求超时 10s，响应上限 1MB，轮询间隔 2s，二维码 TTL 60s，最多 10 次失败。状态 0/1 继续，2 完成，3 过期。