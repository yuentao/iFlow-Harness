## Responsibility
Toast domain host message handler. Shares one stack for host notices and WebView-local notices.

## Coupled files
`webview/src/store/runtime.ts`
`webview/src/store/handlers/context.ts`

## Contract
Exports `handleToastMessage: HostMessageHandler`. Handles `toast` (returns true) and `dismissToast` (returns false).

## Invariants
Local ids and host ids are separate sequences; dismissal matches stored `toastId`. Persistent pills stay until `dismissToast`. Sticky pills stay but may be closed locally.
