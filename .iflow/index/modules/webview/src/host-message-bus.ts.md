## Responsibility
Webview 唯一的 Host→Webview 消息入口，按 `type` 分发到订阅者。

## Coupled files
`shared/messages`。

## Contract
导出 `subscribeHostMessage`、`installHostMessageSink`、`isKnownHostMessageType` 与 `HostMessageHandler`；订阅函数返回取消订阅回调。

## Invariants
先投递 sink 再投递订阅者；监听器惰性创建、空闲后移除；单个处理器抛错不影响其余。
