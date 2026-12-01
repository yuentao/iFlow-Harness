## Responsibility
Defines ToastSlice and createToastSlice for WebView-local notices.
## Coupled files
webview/src/store/runtime.ts; webview/src/store/types.ts
## Contract
Exposes toasts, dismissToast(id), notify(message, level?); uses ToastItem level.
## Invariants
Local notices share host toast stack and id sequence; notify auto-dismisses after LOCAL_TOAST_MS.