## Responsibility
Webview 至 Host 消息的表驱动路由模块，将 `WebviewToHost` 消息类型映射到四个域分派器。

## Coupled files
依赖 `shared/messages.ts` 的 `WebviewToHost`；由 `src/panel/panel.ts` 注入 `WebviewRouteCtx`。

## Contract
导出 `WebviewRouteCtx`、`WebviewRouteHandler`、`WEBVIEW_ROUTES`、`WEBVIEW_ROUTE_TYPES`、`assertAllWebviewTypesRouted`。

## Invariants
纯类型数据模块不导入 `vscode`；键集合与 `WebviewToHost["type"]` 编译期严格一一对应。