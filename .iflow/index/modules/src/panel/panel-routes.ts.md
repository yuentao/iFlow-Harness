## Responsibility
表驱动的 Webview→Host 消息路由。把每个 WebviewToHost type 映射到域处理器。

## Coupled files
- src/panel/panel.ts

## Contract
导出 WebviewRouteCtx、WebviewRouteHandler、WEBVIEW_ROUTES、WEBVIEW_ROUTE_TYPES、assertAllWebviewTypesRouted。

## Invariants
WebviewToHost 的 type 键集必须一致。漏项或多项编译期报错。未知类型沿用原告警。