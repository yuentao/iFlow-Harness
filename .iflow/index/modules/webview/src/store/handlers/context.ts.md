## Responsibility
Defines the narrow handler context and host-message handler type for store dispatch handlers.

## Coupled files
Imported by `webview/src/store/handlers/qq.ts`, `session.ts`, `settings.ts`, `super.ts`, and `index.ts`.

## Contract
`HandlerCtx` exposes `get`, `set`, `clearPendingTimer`, `requestResync`; handlers return true when they claim a message.

## Invariants
Handlers are pure dispatch targets; `applyHostMessage` remains the dispatcher.