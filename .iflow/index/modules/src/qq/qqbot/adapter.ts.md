## Responsibility
实现 QQBot WebSocket 通道适配器，负责鉴权、心跳、重连、事件归一化与发送。

## Coupled files
- `src/qq/adapter/types.ts`

## Contract
导出 QqBotAdapter、QQBOT_OP、QQBOT_INTENTS、TOKEN_REFRESH_SKEW_MS 及端口接口。

## Invariants
仅通过 QqBotTransport 连接；token 刷新提前 5 分钟；心跳缺失 ACK 上限 1；入站去重 TTL 2 分钟。