## Responsibility
Zustand slice providing WebView-local toast notices (`toasts`, `notify`, `dismissToast`) on the shared ChatStore surface.

## Coupled files
`webview/src/store/types.ts`, `webview/src/store/runtime.ts`, `webview/src/store/slices/host.ts`

## Contract
Exports `ToastSlice` interface and `createToastSlice: StateCreator<ChatStore, [], [], ToastSlice>`. `notify(message, level = "info")` appends a `ToastItem` with a monotonic id from `rt.toastSeq`.

## Invariants
Local toasts share the host toast stack and id sequence so `dismissToast` works for both. Auto-dismiss fires after `LOCAL_TOAST_MS` via `setTimeout`.