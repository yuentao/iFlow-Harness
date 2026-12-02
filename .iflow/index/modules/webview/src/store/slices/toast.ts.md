## Responsibility
Provides the Zustand toast slice for WebView-local notices.

## Coupled files
`webview/src/store/types.ts`; `../runtime`; `zustand`.

## Contract
Exports `ToastSlice` and `createToastSlice`. State: `toasts`, `dismissToast`, `notify`.

## Invariants
`notify` assigns a sequence id and auto-dismisses via `LOCAL_TOAST_MS`. Local notices share the host toast id sequence.