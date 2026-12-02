## Responsibility
Table-driven Webview→Host message router mapping each WebviewToHost type to a domain handler.

## Coupled files
Imports shared/messages.js; ChatPanel injects WebviewRouteCtx.

## Contract
Exports WebviewRouteCtx, WebviewRouteHandler, WEBVIEW_ROUTES, WEBVIEW_ROUTE_TYPES, assertAllWebviewTypesRouted.

## Invariants
Key set must equal WebviewToHost types; missing or extra keys fail type checks; unknown types warn as before.