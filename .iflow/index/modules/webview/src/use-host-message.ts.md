## Responsibility
Provides useHostMessage hook to subscribe one Host→Webview message type for a component lifetime.
## Coupled files
webview/src/host-message-bus.ts
## Contract
Exports useHostMessage<T extends HostToWebview["type"]>(type, handler): void; handler receives typed message.
## Invariants
Handler stored in ref; subscribes once per type; unsubscribe on unmount; subscribers run in registration order.