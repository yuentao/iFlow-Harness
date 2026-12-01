# webview/src/store/handlers/index.ts

## Responsibility
按固定顺序组装宿主消息处理器数组，替代原 applyHostMessage 的 if 链。

## Coupled files
webview/src/store/handlers/context、webview/src/store/handlers/qq、webview/src/store/handlers/session、webview/src/store/handlers/settings、webview/src/store/handlers/super、webview/src/store/handlers/toast、webview/src/store/handlers/ui

## Contract
导出 hostMessageHandlers: HostMessageHandler[]，顺序为 session → super → qq → settings → ui → toast。

## Invariants
顺序沿用原 if 链以保持行为等价；各消息类型互斥，顺序不构成正确性依赖。
