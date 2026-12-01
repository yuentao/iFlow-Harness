## Responsibility
提供 WebView 本地 toast slice：维护 toasts 列表、notify 新增与 dismissToast 移除。
## Coupled files
webview/src/store/types.ts
## Contract
导出 ToastSlice 与 createToastSlice；notify(message, level=info) 生成带自增 id 的 ToastItem。
## Invariants
本地 toast 与宿主 toast 共用 id 序列与通知面；notify 后 LOCAL_TOAST_MS 自动 dismiss。