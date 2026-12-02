## Responsibility
Defines the Zustand chat store, host-message listener, webview types, and a mock host.

## Coupled files
Consumed by `webview/src/main.tsx`; handler domains live under `webview/src/store/handlers/`.

## Contract
`useChat` holds session, settings, QQ, memory, super and UI state; `setupHostListener` returns a disposer.

## Invariants
Host messages update store state; mock host mirrors snapshots, patches, toasts, settings, memory, queue and auth.