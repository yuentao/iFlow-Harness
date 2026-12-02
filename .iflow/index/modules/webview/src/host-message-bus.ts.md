## Responsibility
Single Host→Webview ingress owning one `window` `message` listener and per-type subscriber dispatch.

## Coupled files
`webview/src/host-message-bus.ts`

## Contract
Exports `HostMessageHandler`, `isKnownHostMessageType(type)`, `subscribeHostMessage(type, handler): () => void`, `installHostMessageSink(handler): () => void`.

## Invariants
The store sink runs before per-type subscribers. Listener is created lazily and removed once sink and subscribers are gone. A throwing subscriber is logged and does not block the rest.
