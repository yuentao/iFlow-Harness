## Responsibility
Central type module for the WebView chat store: pending-op locks, toast item shape and the composed `ChatStore` type over all domain slices.

## Coupled files
`webview/src/store/slices/host.ts`, `webview/src/store/slices/qq.ts`, `webview/src/store/slices/session.ts`, `webview/src/store/slices/settings.ts`, `webview/src/store/slices/super.ts`, `webview/src/store/slices/toast.ts`, `webview/src/store/slices/ui.ts`, `shared/messages.ts`

## Contract
Exports `PendingOpKind` (`"profile" | "model" | "mode" | "think"`), `PendingOp`, `ToastItem`, `ChatStore` (intersection of all slices), `StoreGetter` and `StoreSetter`.

## Invariants
`ChatStore` is composed from the slice interfaces so existing `useChat((s) => s.x)` subscriptions keep their types. `ToastItem` carries optional `countdownDeadline`, `displayOnly`, `toastId`, `persistent`, `sticky`, `action`, `actions` and `preview`.