## Responsibility
Defines the table-driven Webview-to-host message routing map.
## Coupled files
Uses shared Webview-to-host message types.
## Contract
Exports `WebviewRouteCtx`, `WebviewRouteHandler`, `WEBVIEW_ROUTES` and `WEBVIEW_ROUTE_TYPES`.
## Invariants
Compile-time assertion requires every `WebviewToHost` type to have a route.