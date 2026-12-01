## Responsibility
处理宿主 toast 与 dismissToast 消息，把宿主通知并入 WebView 本地通知栈。

## Coupled files
- webview/src/store/runtime.ts
- webview/src/store/handlers/context.ts

## Contract
导出 handleToastMessage；toast 消息追加到 toasts，dismissToast 按 toastId 过滤。

## Invariants
持久与 sticky 通知不自动超时；倒计时通知按 countdownDeadline；默认时长限制在 2000–15000ms。