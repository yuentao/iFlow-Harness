## Responsibility
React hook subscribing a component to one Host→Webview message type for its mount lifetime.

## Coupled files
`webview/src/host-message-bus.ts`, `shared/messages.ts`

## Contract
Exports `useHostMessage<T extends HostToWebview["type"]>(type, handler)`. Handler is stored in a ref and refreshed on every render; subscribes once per `type` via `subscribeHostMessage` and disposes on unmount or type change.

## Invariants
Handlers are not re-registered on every render, avoiding `window` listener churn. Multiple subscribers of the same type are called in registration order.