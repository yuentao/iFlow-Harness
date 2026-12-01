## Responsibility
提供 React hook，按 Host→Webview 消息类型订阅 host-message-bus 并保持处理器最新。
## Coupled files
webview/src/host-message-bus.ts
shared/messages
## Contract
导出 useHostMessage<T>(type, handler)；挂载时 subscribeHostMessage，卸载时执行 disposer。
## Invariants
handler 存入 ref 并在每次渲染刷新；同一 type 的多个订阅者按注册顺序调用。