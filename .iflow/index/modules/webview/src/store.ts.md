## Responsibility
Central Zustand chat store and host-message listener setup for the webview.

## Coupled files
webview/src/main.tsx; ./store/types; zustand.

## Contract
Exports useChat and setupHostListener. setupHostListener returns a disposer. Re-exports PendingOpKind and ToastItem.

## Invariants
Store is created with zustand create. Host listener is single. Mock host data supports local development.