## Responsibility
Exports the ordered `hostMessageHandlers` array that dispatches host messages to handler functions.

## Coupled files
`webview/src/store/handlers/context.ts`, `webview/src/store/handlers/session.ts`, `webview/src/store/handlers/super.ts`, `webview/src/store/handlers/qq.ts`, `webview/src/store/handlers/settings.ts`, `webview/src/store/handlers/ui.ts`, `webview/src/store/handlers/toast.ts`

## Contract
Exports `hostMessageHandlers: HostMessageHandler[]` in order session → super → qq → settings → ui → toast. Handles message types defined by `HostMessageHandler`.

## Invariants
Handler order mirrors the original `applyHostMessage` if-chain. Message types are disjoint, so order documents intent rather than correctness.