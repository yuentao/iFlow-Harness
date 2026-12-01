# webview/src/store.ts

## Responsibility
Zustand 全局 store 与宿主消息监听的装配点，并内置 mock host 逻辑供面板独立运行。

## Coupled files
webview/src/store/types

## Contract
导出 useChat = create<ChatStore>()；导出 setupHostListener(): () => void；转出 PendingOpKind、ToastItem 类型。

## Invariants
store 为单例；mock host 通过 broadcast 发送 HostToWebview 消息；mock 状态字段与真实宿主消息同构。
