## Responsibility
Handles host `toast` and `dismissToast` messages for the shared toast stack.

## Coupled files
- `webview/src/store/runtime.ts`

## Contract
Exports `handleToastMessage: HostMessageHandler`. Adds host toasts and handles host dismissal.

## Invariants
Persistent and sticky toasts skip auto-dismiss. Others use countdown or 2s–15s timeout. Dismissal matches stored `toastId`.