## Responsibility
定义 WebView 聊天 store 的公共类型：PendingOp、ToastItem 与组合 ChatStore。
## Coupled files
webview/src/store/slices/toast.ts
webview/src/store/slices/ui.ts
## Contract
导出 PendingOpKind、PendingOp、ToastItem、ChatStore、StoreGetter、StoreSetter。
## Invariants
ChatStore 由各领域 slice 组合；ToastItem 支持 action、actions、preview 与 countdownDeadline。