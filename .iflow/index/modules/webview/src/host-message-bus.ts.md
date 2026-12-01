## Responsibility
webview 唯一的 Host→Webview 消息入口：单例 window message 监听与按 type 分发。

## Coupled files
本批次摘录未确认引用方文件。

## Contract
导出 subscribeHostMessage、installHostMessageSink、isKnownHostMessageType 与 HostMessageHandler；订阅返回取消函数。

## Invariants
先投递 store sink 再投递按 type 订阅者；单个订阅者抛错只记录日志不阻断其余；sink 与订阅者都清空后移除监听。
