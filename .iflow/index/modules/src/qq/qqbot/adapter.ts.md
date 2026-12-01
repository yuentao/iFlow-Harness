## Responsibility
QQBot WebSocket 通道适配器：令牌刷新、心跳、重连/恢复、入站归一化与富媒体上传。

## Coupled files
src/qq/adapter/types.ts 定义 ChannelAdapter 与 InboundMessage。

## Contract
导出 QqBotAdapter、QqBotTransport、QqBotSocket、QqBotAdapterDeps、QQBOT_OP、QQBOT_INTENTS 与超时常量。

## Invariants
令牌刷新提前 5 分钟；握手超时 20s；恢复握手 8s；重连最大延迟 8s；恢复最大失败 1 次；入站去重 TTL 2 分钟。