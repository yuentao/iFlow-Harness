## Responsibility
Defines WebView store types: PendingOpKind, PendingOp, ToastItem, ChatStore, StoreGetter, StoreSetter.
## Coupled files
webview/src/store/slices/toast.ts; webview/src/store/slices/ui.ts; webview/src/store/slices/host.ts
## Contract
ChatStore composes SessionSlice, SuperSlice, and other slice types; ToastItem carries optional host toast fields.
## Invariants
ToastItem optional fields include countdownDeadline, displayOnly, toastId, persistent, sticky, action, actions, preview.