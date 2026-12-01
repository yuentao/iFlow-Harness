## Responsibility
实现 QQ 官方机器人网关的 `ChannelAdapter`，负责鉴权令牌刷新、WebSocket 建连/恢复、心跳与消息去重。

## Coupled files
实现 `src/qq/adapter/types.ts` 的 `ChannelAdapter`；配置与网关协调见 `src/qq/config.ts`（导入大纲被截断）。

## Contract
导出 `QqBotAdapter`、`QqBotTransport`、`QqBotSocket`、`QqBotAdapterDeps`、`QQBOT_OP` 与 `QQBOT_INTENTS`。

## Invariants
Token 提前 `TOKEN_REFRESH_SKEW_MS` 刷新；入站 `seenInbound` 去重 TTL 为 2 分钟且上限 5000 条。