## Responsibility
Defines the narrow store surface shared by host-message handlers: `HandlerCtx` and `HostMessageHandler`.

## Coupled files
`shared/messages`
`webview/src/store/types.ts`
`webview/src/store/handlers/index.ts`

## Contract
`HandlerCtx` exposes `get`, `set`, `clearPendingTimer`, `requestResync`. `HostMessageHandler = (ctx, msg) => boolean`, returning `true` when the message is claimed, including claimed-but-rejected cases.

## Invariants
Handlers are pure dispatch targets; `applyHostMessage` stays a dispatcher only.