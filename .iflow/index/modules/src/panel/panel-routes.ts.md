## Responsibility
Table-driven Webview→Host routing; maps wire types to session, approval, super-agent, and QQ handlers.
## Coupled files
shared/messages.js
## Contract
Exports route context/handler types, `WEBVIEW_ROUTES`, `WEBVIEW_ROUTE_TYPES`, and `assertAllWebviewTypesRouted`.
## Invariants
`WEBVIEW_ROUTE_TYPES` must cover every `WebviewToHost["type"]`; missing types fail the `never` assertion.