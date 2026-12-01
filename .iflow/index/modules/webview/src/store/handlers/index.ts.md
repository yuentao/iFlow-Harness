## Responsibility
Ordered registry of host-message handlers for the webview store dispatcher.

## Coupled files
webview/src/store/handlers/context.ts; session, super, qq, settings, toast, ui handlers.

## Contract
Exports hostMessageHandlers. Order: session, super, qq, settings, ui, toast.

## Invariants
Order mirrors original applyHostMessage if-chain. Message types are disjoint. Order documents intent, not correctness.