## Responsibility
Defines the webview chat store public types and slice composition.

## Coupled files
`webview/src/store/slices/toast.ts`, `webview/src/store/slices/ui.ts`, `shared/messages`.

## Contract
Exports `PendingOpKind`, `PendingOp`, `ToastItem`, `ChatStore`, `StoreGetter`, `StoreSetter`.

## Invariants
`ChatStore` composes domain slices. `ToastItem` includes host id, countdown, display, action and preview metadata.