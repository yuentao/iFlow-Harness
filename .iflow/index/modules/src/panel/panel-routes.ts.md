## Responsibility
Webview → Host 消息路由表（表驱动），把「wire 类型 → 域」收拢成唯一来源。纯类型/数据模块，不 import `vscode`。

## Coupled files
类型来自 `shared/messages.js` 的 `WebviewToHost`；处理逻辑仍在 `src/panel/panel.ts` 的各分域方法内。

## Contract
导出 `WebviewRouteCtx`、`WebviewRouteHandler`、`WEBVIEW_ROUTES`、`WEBVIEW_ROUTE_TYPES`、`assertAllWebviewTypesRouted`。

## Invariants
key 集合严格等于 `WebviewToHost["type"]`；漏项与多项均编译期报错。`setCodeContext` 不属此表。